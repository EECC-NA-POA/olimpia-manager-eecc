import { getActionErrorDescription, isRefusal } from './api/actionErrors';
import {
  type AttendanceStatus,
  createGoneError,
  fetchMarks,
  fetchRollCallDetails,
  type RollCall,
  type RollCallDetails,
  type RollCallMark,
  saveMarks,
  saveRollCallDetails,
} from './api/attendance';
import { AUTH_STORAGE_KEY } from './supabase';
import { ROLL_CALLS_KEY } from './waitingKeys';
import { inPortuguese, t } from '@/i18n/t';

type Marks = Record<string, AttendanceStatus>;

/** O que a pessoa salvou em uma chamada */
export interface RollCallAnswer {
  eventId: string;
  rollCall: RollCall;
  isNew: boolean;
  /** Data, descrição e observação que a tela mostrava. Nulo: ela não mudou nada disso. */
  shownDetails: RollCallDetails | null;
  /** As presenças que o sistema tinha */
  shown: Marks;
  /** Só quem ela marcou ou corrigiu */
  marks: Marks;
}

/** Chamada guardada neste aparelho até chegar ao sistema. Só códigos, nunca o nome de uma pessoa. */
export interface WaitingRollCall extends Omit<RollCallAnswer, 'shownDetails' | 'marks'> {
  /** O que a tela mostrava e o que este aparelho já mandou. Nulo: nada mudou na data, na descrição nem na observação. */
  seenDetails: RollCallDetails[] | null;
  /** `sent`: o que este aparelho já mandou para a pessoa, mesmo sem ter recebido a resposta */
  marks: Record<string, { status: AttendanceStatus; sent: AttendanceStatus[] }>;
  savedAt: number;
  /** Muda a cada vez que a pessoa salva: o que ela corrigiu durante um envio ainda precisa subir */
  revision: number;
  wasTried: boolean;
  /** Por que o sistema não aceitou. Só tenta de novo com um toque. */
  refusal?: string;
  /** Já subiu, mas estas mudanças ficaram de fora: outra pessoa mudou antes. Espera só ser lida. */
  overruled?: { marks: Marks; details: Partial<RollCallDetails> };
}

export interface RollCallQueueState {
  isSending: boolean;
  /** Por que a última tentativa parou */
  problem: 'offline' | 'noAnswer' | null;
  /** Falso quando o aparelho não deixa guardar: fechar o site perde a chamada */
  isStored: boolean;
}

const PREFIX = ROLL_CALLS_KEY;
const TIMEOUT_MS = 30_000;
/** Quem acabou de salvar estava vendo o sistema como ele é. Depois disto, confere antes de gravar. */
const FRESH_MS = 10_000;
const FIELDS = ['start', 'end', 'description', 'notes'] as const;

/** Uma chave por chamada: duas abas não apagam uma a chamada da outra */
const getKey = (userId: string, { eventId, rollCall }: Pick<WaitingRollCall, 'eventId' | 'rollCall'>) => `${PREFIX}${userId}:${eventId}:${rollCall.id}`;

export const isRollCallKey = (key: string | null) => !!key?.startsWith(PREFIX);

/** As que não couberam no aparelho valem enquanto o site estiver aberto */
const memory = new Map<string, string>();
let state: RollCallQueueState = { isSending: false, problem: null, isStored: true };
const listeners = new Set<() => void>();
const sentListeners = new Set<(sent: WaitingRollCall) => Promise<void>>();

const update = (changes: Partial<RollCallQueueState> = {}) => {
  state = { ...state, isStored: memory.size === 0, ...changes };
  listeners.forEach(listener => listener());
};

/** Um objeto novo a cada mudança na fila ou no envio */
export const getRollCallQueueState = () => state;

export function subscribeToRollCallQueue(listener: () => void) {
  // Outra aba guardou ou enviou
  const onStorage = ({ key }: StorageEvent) => { if (isRollCallKey(key)) update(); };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Avisa com a chamada que subiu, antes de ela sair da fila: assim a tela nunca volta a mostrar o que havia antes */
export function onRollCallSent(listener: (sent: WaitingRollCall) => Promise<void>) {
  sentListeners.add(listener);
  return () => { sentListeners.delete(listener); };
}

const readKey = (key: string): WaitingRollCall | null => {
  try {
    return JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

const write = (userId: string, call: WaitingRollCall) => {
  const key = getKey(userId, call);
  const text = JSON.stringify(call);
  try {
    localStorage.setItem(key, text);
    memory.delete(key);
  } catch (error) {
    console.error('Falha ao guardar a chamada no aparelho', error);
    memory.set(key, text);
  }
  update();
};

export function forgetRollCall(userId: string, call: WaitingRollCall) {
  const key = getKey(userId, call);
  memory.delete(key);
  localStorage.removeItem(key);
  update();
}

/** Tudo o que esta pessoa tem guardado neste aparelho, de qualquer evento, da mais antiga para a mais nova */
export const listRollCalls = (userId: string): WaitingRollCall[] =>
  [...new Set([...Object.keys(localStorage), ...memory.keys()])]
    .filter(key => key.startsWith(`${PREFIX}${userId}:`))
    .map(readKey)
    .filter((call): call is WaitingRollCall => !!call)
    .sort((a, b) => a.savedAt - b.savedAt);

export const canStillSend = ({ refusal, overruled }: WaitingRollCall) => !refusal && !overruled;

/** Quantas ainda podem subir. As recusadas dependem da pessoa. */
export const countWaitingRollCalls = (userId: string) => listRollCalls(userId).filter(canStillSend).length;

const pickDetails = ({ start, end, description, notes }: RollCallDetails): RollCallDetails => ({ start, end, description, notes });

/** Guarda no aparelho o que a pessoa salvou, por cima do que já esperava nesta chamada */
export function keepRollCall(userId: string, { shownDetails, marks, ...answer }: RollCallAnswer) {
  const stored = readKey(getKey(userId, answer));
  const waiting = stored?.overruled ? null : stored;
  const { creatorName: _name, ...rollCall } = answer.rollCall;
  const changesDetails = answer.isNew || !!shownDetails;
  write(userId, {
    eventId: answer.eventId,
    rollCall: waiting && !changesDetails ? waiting.rollCall : rollCall,
    isNew: waiting?.isNew ?? answer.isNew,
    seenDetails: waiting?.seenDetails ?? (shownDetails ? [pickDetails(shownDetails)] : answer.isNew ? [] : null),
    // De quem já esperava, vale o que a tela mostrava na primeira vez
    shown: { ...answer.shown, ...Object.fromEntries(Object.entries(waiting?.shown ?? {}).filter(([id]) => waiting!.marks[id])) },
    marks: {
      ...waiting?.marks,
      ...Object.fromEntries(Object.entries(marks).map(([id, status]) => [id, { status, sent: waiting?.marks[id]?.sent ?? [] }])),
    },
    savedAt: waiting?.savedAt ?? Date.now(),
    revision: (waiting?.revision ?? 0) + 1,
    wasTried: waiting?.wasTried ?? false,
  });
}

/** A pessoa quer tentar outra vez uma chamada recusada */
export const reopenRollCall = (userId: string, { refusal: _reason, ...call }: WaitingRollCall) => write(userId, call);

/** As presenças do sistema com o que ainda espera neste aparelho por cima */
export function overlayMarks(marks: RollCallMark[], { rollCall: { id: rollCallId }, marks: waiting }: WaitingRollCall): RollCallMark[] {
  return [
    ...marks.filter(({ athleteId }) => !waiting[athleteId]),
    ...Object.entries(waiting).map(([athleteId, { status }]) => ({ rollCallId, athleteId, status })),
  ];
}

/** As presenças que a tela mostrava, para abrir a chamada sem internet */
export const getShownMarks = ({ rollCall, shown }: WaitingRollCall): RollCallMark[] =>
  Object.entries(shown).map(([athleteId, status]) => ({ rollCallId: rollCall.id, athleteId, status }));

/** A lista do sistema com as chamadas que esperam neste aparelho, cada uma aparecendo uma vez só */
export function overlayRollCalls(rollCalls: RollCall[], waiting: WaitingRollCall[]): RollCall[] {
  const byId = new Map(rollCalls.map(rollCall => [rollCall.id, rollCall]));
  waiting.forEach(({ rollCall, seenDetails }) => {
    const saved = byId.get(rollCall.id);
    byId.set(rollCall.id, !saved ? rollCall : seenDetails ? { ...saved, ...pickDetails(rollCall) } : saved);
  });
  return [...byId.values()].sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());
}

const isSameTime = (a: string | null, b: string | null) => !!a && !!b && new Date(a).getTime() === new Date(b).getTime();
const isSameField = (field: (typeof FIELDS)[number], a: RollCallDetails, b: RollCallDetails) =>
  a[field] === b[field] || ((field === 'start' || field === 'end') && isSameTime(a[field], b[field]));

interface SavedRollCall {
  details: RollCallDetails;
  marks: RollCallMark[];
}

/**
 * O que ainda falta mandar. O que está diferente no sistema e este aparelho nunca viu nem mandou
 * foi mudado depois por outra pessoa: fica como está lá, e quem salvou aqui é avisado.
 */
export function getMissing({ rollCall, seenDetails, shown, marks }: WaitingRollCall, saved: SavedRollCall | null) {
  const overruled: NonNullable<WaitingRollCall['overruled']> = { marks: {}, details: {} };
  const wanted = pickDetails(rollCall);
  const all = Object.entries(marks);
  if (!saved) return { details: seenDetails && wanted, marks: all.map(([athleteId, { status }]) => ({ athleteId, status })), overruled };

  const details = { ...saved.details };
  let hasNewDetails = false;
  if (seenDetails) FIELDS.filter(field => !isSameField(field, wanted, saved.details)).forEach(field => {
    if (seenDetails.some(seen => isSameField(field, seen, saved.details))) {
      Object.assign(details, { [field]: wanted[field] });
      hasNewDetails = true;
    } else if (!seenDetails[0] || !isSameField(field, wanted, seenDetails[0])) {
      Object.assign(overruled.details, { [field]: wanted[field] });
    }
  });

  const savedMarks = new Map(saved.marks.map(({ athleteId, status }) => [athleteId, status]));
  const missing = all.flatMap(([athleteId, { status, sent }]) => {
    const current = savedMarks.get(athleteId);
    if (current === status) return [];
    if (!current || current === shown[athleteId] || sent.includes(current)) return [{ athleteId, status }];
    overruled.marks[athleteId] = status;
    return [];
  });
  return { details: hasNewDetails ? details : null, marks: missing, overruled };
}

const isSignedIn = (userId: string) => {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null')?.user?.id === userId;
  } catch {
    return false;
  }
};

/** Um pedido com prazo, e só com a conta dona da chamada: para quem saiu, o banco responde vazio, como se nada existisse */
const ask = async <T,>(userId: string, request: () => Promise<T>): Promise<T> => {
  const checkAccount = () => { if (!isSignedIn(userId)) throw new Error(t('A conta mudou durante o envio')); };
  checkAccount();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(t('Tempo esgotado'))), TIMEOUT_MS); });
  const answer = await Promise.race([request(), timeout]).finally(() => clearTimeout(timer));
  checkAccount();
  return answer;
};

/** Falso quando a pessoa apagou a chamada, ou salvou de novo durante o envio */
async function sendRollCall(userId: string, call: WaitingRollCall): Promise<boolean> {
  const { id, representation } = call.rollCall;
  const key = getKey(userId, call);
  const isFirstTry = !call.wasTried && (call.isNew || Date.now() - call.savedAt < FRESH_MS);
  let saved: SavedRollCall | null = null;
  if (!isFirstTry) {
    const details = await ask(userId, () => fetchRollCallDetails(id));
    if (details) saved = { details, marks: await ask(userId, () => fetchMarks([id])) };
    else if (!call.isNew) throw createGoneError();
  }
  const { details, marks, overruled } = getMissing(call, saved);

  // Anota antes de mandar: a resposta pode se perder, e o valor já estar no sistema
  const latest = readKey(key);
  if (!latest) return false;
  const nextMarks = { ...latest.marks };
  marks.filter(({ athleteId }) => nextMarks[athleteId]).forEach(({ athleteId, status }) => {
    const mark = nextMarks[athleteId];
    nextMarks[athleteId] = { ...mark, sent: [...new Set([...mark.sent, status])] };
  });
  write(userId, { ...latest, marks: nextMarks, seenDetails: details ? [...(latest.seenDetails ?? []), details] : latest.seenDetails, wasTried: true });

  if (details) await ask(userId, () => saveRollCallDetails({ id, isNew: call.isNew && !saved, representationId: representation.id, userId, details }));
  if (marks.length > 0) await ask(userId, () => saveMarks(id, userId, marks));

  const isOverruled = Object.keys({ ...overruled.marks, ...overruled.details }).length > 0;
  const confirmed: WaitingRollCall = {
    ...call,
    rollCall: { ...call.rollCall, ...(details ?? saved?.details) },
    marks: Object.fromEntries(Object.entries(call.marks).filter(([athleteId]) => !overruled.marks[athleteId])),
  };
  await Promise.all([...sentListeners].map(listener => listener(confirmed)));
  const now = readKey(key);
  if (now && now.revision !== call.revision) return false;
  if (now && isOverruled) write(userId, { ...now, overruled });
  else if (now) forgetRollCall(userId, now);
  return true;
}

/** Falharam na última vez, sem o banco dizer por quê: vão por último, para não segurar as outras */
let failed = new Set<string>();

async function sendAll(userId: string): Promise<number> {
  const last = failed;
  failed = new Set();
  let sentCount = 0;
  let problem: RollCallQueueState['problem'] = null;
  const getNext = () => {
    const open = listRollCalls(userId).filter(canStillSend);
    return open.find(({ rollCall }) => !last.has(rollCall.id)) ?? open[0];
  };
  if (!isSignedIn(userId) || !getNext()) {
    if (state.problem) update({ problem: null });
    return 0;
  }
  update({ isSending: true });
  for (let call = getNext(); call && !problem; call = getNext()) {
    try {
      if (await sendRollCall(userId, call)) sentCount += 1;
    } catch (error) {
      console.error('Chamada não enviada', error);
      const stored = readKey(getKey(userId, call));
      if (!isRefusal(error) || !isSignedIn(userId)) {
        failed.add(call.rollCall.id);
        problem = navigator.onLine ? 'noAnswer' : 'offline';
      } else if (stored?.revision === call.revision) {
        write(userId, { ...stored, refusal: inPortuguese(() => getActionErrorDescription(error)) });
      }
    }
  }
  update({ isSending: false, problem });
  return sentCount;
}

/** Um envio por vez, mesmo com duas abas. Se a outra não solta a vez, este fica para a próxima. */
async function takeTurn(userId: string): Promise<number> {
  if (!navigator.locks) return sendAll(userId);
  const waiting = new AbortController();
  const timer = setTimeout(() => waiting.abort(), TIMEOUT_MS);
  try {
    return await navigator.locks.request(`envio-de-chamadas:${userId}`, { signal: waiting.signal }, () => {
      clearTimeout(timer);
      return sendAll(userId);
    });
  } catch (error) {
    console.error('Envio das chamadas adiado', error);
    return 0;
  }
}

let lastTurn: Promise<unknown> = Promise.resolve();
const nextTurns = new Map<string, Promise<number>>();

/** Tenta mandar todas as chamadas desta pessoa, de qualquer evento. Devolve quantas subiram e nunca falha. */
export function sendRollCalls(userId: string): Promise<number> {
  // A vez que ainda não começou já vai levar o que acabou de ser guardado
  const next = nextTurns.get(userId);
  if (next) return next;
  const turn = lastTurn.then(() => {
    nextTurns.delete(userId);
    return takeTurn(userId);
  });
  nextTurns.set(userId, turn);
  lastTurn = turn;
  return turn;
}
