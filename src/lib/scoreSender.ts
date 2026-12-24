import { hashKey, notifyManager, type QueryClient } from '@tanstack/react-query';
import { getActionErrorDescription, isRefusal } from './api/actionErrors';
import {
  fetchScores, fetchScoringModel, getContent, isOwnedBy, removeScores, RepeatedScoreError, type Score, type ScoringModel, StaleScoreError, writeChanges, writeConfirmed,
} from './api/scores';
import { changeCopy, getOwner } from './deviceCopy';
import { createQueueStore, type QueueNotices, type QueueRefusal } from './queueStore';
import { describeDoubt, describeOwner } from './queueText';
import {
  acceptDoubt, dropDoubt, getBasis, getHeats, getPersonKey, getStep, isSameBasis, type NewMark, queueConfirmation, type QueueChange, type QueuedScore, queueMark, queueRemoval, type Step,
} from './scoreQueue';
import { FINAL_HEAT } from './scoring';
import { getRulesKind, type TemplateKind } from './scoringTemplates';
import { supabase } from './supabase';
import { LostTurnError, takeTurn } from './tabTurn';
import { inPortuguese } from '@/i18n/t';

const RETRY_MS = 15000;
/** Leitura que não termina não pode segurar a fila. A gravação já tem limite em cada pedido (`supabase.ts`). */
const TIMEOUT_MS = 30000;
/** A página fechou no meio de uma gravação: a nota que ela mandava ainda pode estar chegando, e outra viraria nota repetida */
const SETTLE_MS = 6000;
/** Leitura mais velha que isto não serve para decidir uma gravação */
const FRESH_MS = 8000;
/** Quantas pessoas vão juntas: uma bateria inteira sobe logo, sem afogar o sinal do celular */
const PARALLEL = 4;
/** Quantas pessoas entre uma leitura e outra: o que já subiu sai da fila aos poucos, mesmo em sinal ruim */
const ROUND = 20;
/** Quedas seguidas até parar e esperar a internet */
const MAX_DROPS = 3;
const DROP_PAUSE_MS = 2000;
/** Só o que esperou mais que isto pode ter perdido uma mudança da organização na prova */
const LONG_WAIT_MS = 60000;
const MAX_WRITES = 3;

/** Nestes jeitos de ganhar a nota de cada juiz completa a dos outros: outra que chega não põe a conferência em dúvida */
const JOINED: (TemplateKind | null)[] = ['attempts', 'height', 'rounds', 'criteria'];

export interface SenderState {
  waiting: QueuedScore[];
  notices: QueueNotices;
  isSending: boolean;
  /** O último envio parou por falta de internet */
  isOffline: boolean;
  /** A internet chega, mas o sistema não responde */
  isServerDown: boolean;
  /** Falso quando o aparelho não deixa guardar: fechar a página perde as marcas */
  isStored: boolean;
  /** Quando subiu tudo o que tinha ficado preso */
  doneAt: number | null;
}

const CLOSED_TEXT = 'O evento foi encerrado antes de estas marcas subirem. Elas continuam neste celular: mostre esta tela à organização.';

/** A conta neste aparelho não é mais a que lançou: a fila dela espera ela voltar */
class OtherAccountError extends Error {}

const pause = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
const withTimeout = <T,>(request: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Tempo esgotado')), TIMEOUT_MS); });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
};

/** O pedido nem chegou ao servidor. Resposta do banco vem com o código dele. */
const isNetworkError = (error: unknown) => {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: string };
  return navigator.onLine === false || (!/^([0-9A-Z]{5}|PGRST\w+)$/.test(String(code ?? '')) && /failed to fetch|network|load failed|internet connection|abort|esgotado/i.test(message ?? ''));
};

interface PendingStep {
  entry: QueuedScore;
  step: Extract<Step, { type: 'write' | 'remove' | 'confirm' }>;
}

/**
 * Tudo o que o juiz faz fica primeiro no aparelho e sobe daqui, uma prova por vez. Não depende de
 * nenhuma tela: quem precisa acordar o envio chama `getSender(...).wake()`.
 */
function createSender(queryClient: QueryClient, judgeId: string, eventId: string) {
  const store = createQueueStore(judgeId, eventId);
  const listeners = new Set<() => void>();
  let state: SenderState = { waiting: [], notices: { refusals: {}, changedModalities: [] }, isSending: false, isOffline: false, isServerDown: false, isStored: true, doneAt: null };
  /** O sistema disse não: só tenta de novo com um toque, ou quando a página abre outra vez */
  const blocked = new Set<string>();
  /** Falharam no último envio: vão por último, para não segurar as outras */
  const late = new Set<string>();
  const writes = new Map<string, number>();
  /** O banco não mudou a marca, e ela é a mesma na leitura de depois */
  const unchanged = new Set<string>();
  const repeated = new Set<string>();
  const checkedBasis = new Set<string>();
  let run: Promise<void> | null = null;
  let isWoken = false;
  /** Pedido → o que tomou o lugar dele, ainda na fila */
  const successors = new Map<string, string>();
  let wasStuck = false;

  const update = (changes: Partial<SenderState>) => { state = { ...state, ...changes }; listeners.forEach(listen => listen()); };
  /** Lê o aparelho de novo e avisa as telas. O aviso de um pedido vai embora com ele. */
  const refresh = () => {
    const waiting = store.list();
    const ids = new Set(waiting.map(({ id }) => id));
    const saved = store.readNotices();
    const refusals = Object.fromEntries(Object.entries(saved.refusals).filter(([id]) => ids.has(id)));
    if (Object.keys(refusals).length < Object.keys(saved.refusals).length) store.writeNotices({ ...saved, refusals });
    // O aviso sumiu, tirado por outra aba: o pedido volta a tentar, em vez de ficar parado sem dizer por quê
    [...blocked].filter(id => !refusals[id]).forEach(id => blocked.delete(id));
    [blocked, writes, unchanged, repeated, checkedBasis].forEach(kept => [...kept.keys()].filter(id => !ids.has(id)).forEach(id => kept.delete(id)));
    if (waiting.length === 0 && state.waiting.length > 0 && wasStuck) { wasStuck = false; update({ doneAt: Date.now() }); }
    update({ waiting, notices: { ...saved, refusals }, isStored: store.isStored(), ...(waiting.length > 0 && { doneAt: null }) });
  };
  const change = (changes: QueueChange[]) => {
    changes.forEach(({ entry, replaces }) => { if (entry) replaces.forEach(id => successors.set(id, entry.id)); });
    store.change(changes);
    refresh();
  };
  const writeNotices = (edit: (notices: QueueNotices) => QueueNotices) => { store.writeNotices(edit(store.readNotices())); refresh(); };

  const refuse = (entry: QueuedScore, refusal: Pick<QueueRefusal, 'type' | 'doubt'>, getText: (name: string | undefined, model: ScoringModel | null | undefined) => string) => {
    const { name, modality, model } = inPortuguese(() => describeOwner(queryClient, eventId, entry));
    blocked.add(entry.id);
    writeNotices(notices => ({ ...notices, refusals: { ...notices.refusals, [entry.id]: { ...refusal, text: inPortuguese(() => getText(name, model)), name, modality } } }));
  };
  const isEventClosed = () => !!queryClient.getQueryData<{ isReadOnly: boolean }>(['read-only-event', judgeId, eventId])?.isReadOnly;

  const assertAccount = async () => {
    const { data, error } = await withTimeout(supabase.auth.getSession());
    if (data.session?.user.id === judgeId) return;
    // Sem internet a renovação da entrada falha, e não quer dizer que a pessoa saiu
    throw !data.session && error ? new TypeError('Failed to fetch') : new OtherAccountError();
  };

  /** As notas desta prova, lidas agora com a mesma conta antes e depois, e já na tela */
  const read = async (modalityId: number, needsAll: boolean) => {
    const queryKey = ['scores', eventId, modalityId];
    const isEmptyScreen = () => { const query = queryClient.getQueryState(queryKey); return !!query && query.data === undefined; };
    let isAll = needsAll || isEmptyScreen();
    await assertAccount();
    let scores = await withTimeout(fetchScores(eventId, modalityId, isAll ? undefined : judgeId));
    if (!isAll && isEmptyScreen()) {
      isAll = true;
      scores = await withTimeout(fetchScores(eventId, modalityId));
    }
    const at = Date.now();
    const withMine = (all: Score[]) => [...all.filter(score => score.judgeId !== judgeId), ...scores.filter(score => score.judgeId === judgeId)].sort((a, b) => a.id - b.id);
    // Sem a conta certa o banco responde uma lista vazia, sem erro
    await assertAccount();
    // Uma leitura começada antes da gravação chegaria depois, e a marca sumiria da lista
    await queryClient.cancelQueries({ queryKey });
    if (isAll) queryClient.setQueryData(queryKey, scores);
    else {
      const shown = queryClient.getQueryState<Score[]>(queryKey);
      if (shown?.data) {
        queryClient.setQueryData(queryKey, withMine(shown.data), { updatedAt: shown.dataUpdatedAt });
      }
    }
    // A tela só recebe a leitura no passo seguinte. Sem esperar, a marca some por um instante e a próxima vai para a pessoa errada.
    await new Promise<void>(resolve => { notifyManager.schedule(() => resolve()); });
    // A marca só sai da fila depois de estar aqui: quem reabre sem internet lê a cópia do aparelho
    await changeCopy(getOwner(judgeId, eventId), hashKey(queryKey), withMine);
    return { scores, mine: scores.filter(score => score.judgeId === judgeId), isAll, at };
  };

  const hasSameBasis = (entry: QueuedScore, model: ScoringModel | null) => {
    const heats = entry.confirmed ? [entry.confirmed.heat] : getHeats(entry.changes).map(({ heat }) => heat);
    return !!model && isSameBasis(entry.basis!, getBasis(model.fields, entry, heats.every(heat => heat === FINAL_HEAT)));
  };
  /**
   * A organização mudou a prova enquanto a marca esperava: ela sobe do mesmo jeito, e o juiz fica sabendo.
   * Devolve as regras de agora quando alguém precisa delas: para conferir, sempre.
   */
  const checkBasis = async (modalityId: number, mine: Score[]): Promise<ScoringModel | null> => {
    const entries = state.waiting.filter(entry => entry.modalityId === modalityId && !blocked.has(entry.id));
    const old = entries.filter(({ id, basis, confirmed, removed, at }) => basis && !confirmed && !removed && !checkedBasis.has(id) && Date.now() - at > LONG_WAIT_MS);
    if (old.length === 0 && !entries.some(entry => entry.confirmed && getStep(entry, mine).type === 'confirm')) return null;
    const model = await withTimeout(fetchScoringModel(modalityId));
    old.forEach(({ id }) => checkedBasis.add(id));
    if (old.some(entry => !hasSameBasis(entry, model))) {
      writeNotices(notices => ({ ...notices, changedModalities: [...new Set([...notices.changedModalities, modalityId])] }));
      void queryClient.invalidateQueries({ queryKey: ['scoring-model', modalityId] });
    }
    return model;
  };

  const listPending = () => state.waiting.filter(({ id }) => !blocked.has(id));
  /** O primeiro pedido de cada pessoa: os de depois contam com ele. Uma conferência que não vale mais não segura ninguém. */
  const listFirsts = (modalityId: number, skipped: Set<string>) => {
    const people = new Map<string, QueuedScore>();
    state.waiting.filter(entry => entry.modalityId === modalityId && !(entry.confirmed && blocked.has(entry.id)))
      .forEach(entry => { if (!people.has(getPersonKey(entry))) people.set(getPersonKey(entry), entry); });
    return [...people.values()].filter(entry => !blocked.has(entry.id) && !skipped.has(getPersonKey(entry)));
  };

  /** Por que uma conferência não vale mais. Oficial, só o que o juiz viu. */
  const getLateChange = (entry: QueuedScore, score: Score, scores: Score[], model: ScoringModel | null): string | null => {
    if (entry.basis && !hasSameBasis(entry, model)) return 'A organização mudou esta prova. Confira de novo.';
    const isNews = !!entry.others && listOthers(scores, score).some(content => !entry.others!.includes(content) && content !== entry.confirmed!.content);
    return isNews ? 'Outro juiz deu uma nota diferente. Confira de novo.' : null;
  };

  /** Tira da fila o que o sistema já mostra e diz o que falta gravar */
  const settle = (modalityId: number, skipped: Set<string>, { scores, mine, isAll }: Awaited<ReturnType<typeof read>>, model: ScoringModel | null) => {
    let hasSettled = false;
    let needsAll = false;
    for (;;) {
      const changes: QueueChange[] = [];
      const steps = listFirsts(modalityId, skipped).flatMap((entry): PendingStep[] => {
        const step = getStep(entry, mine, writes.has(entry.id));
        const stop = (type: QueueRefusal['type'], text: string) => { refuse(entry, { type }, () => text); return []; };
        if (step.type === 'done') { changes.push({ replaces: [entry.id] }); return []; }
        if (step.type === 'keep') { changes.push(dropDoubt(entry, step.doubt)); return []; }
        if (step.type === 'ask') { refuse(entry, { type: 'asked', doubt: step.doubt }, (name, rules) => describeDoubt(entry, step.doubt, name, rules)); return []; }
        if (step.type === 'changed') return stop('changed', 'A nota mudou depois que você conferiu. Confira de novo.');
        if (step.type === 'confirm') {
          if (!isAll) { needsAll = true; return []; }
          const reason = getLateChange(entry, step.scores[0], scores, model);
          if (reason) return stop('changed', reason);
        }
        if ((writes.get(entry.id) ?? 0) >= MAX_WRITES) return stop('refused', 'O sistema não guardou esta marca. Avise a organização.');
        return [{ entry, step }];
      });
      if (changes.length === 0) return { steps, hasSettled, needsAll };
      // Uma pessoa pode ter vários pedidos já feitos: o seguinte se compara com a mesma leitura
      hasSettled = true;
      change(changes);
    }
  };

  const send = async (assertTurn: () => void) => {
    /** O servidor falhou nestas pessoas: ficam para o próximo envio, sem segurar as outras */
    const skipped = new Set<string>();
    let drops = 0;
    let needsAll = false;
    let hasSent = false;
    let isServerDown = false;
    /** Uma gravação ficou sem resposta: ainda pode chegar. A página que recarrega também ouve isto antes de fechar. */
    let hasUnanswered = false;
    const settleWriting = () => { if (!hasUnanswered) store.markWriting(null); };
    const succeed = () => { drops = 0; hasSent = true; if (state.isOffline) update({ isOffline: false }); };
    const fail = async (error: unknown, entries: QueuedScore[]) => {
      if (error instanceof OtherAccountError || error instanceof LostTurnError) throw error;
      if (isRefusal(error)) {
        // Se a conta mudou no meio, a recusa não é da marca
        await assertAccount().catch(reason => { if (reason instanceof OtherAccountError) throw reason; });
        const refused = inPortuguese(() => getActionErrorDescription(error));
        entries.forEach(entry => refuse(entry, { type: 'refused' }, () => isEventClosed() ? CLOSED_TEXT : refused));
        return;
      }
      console.error('Marca não enviada', error);
      wasStuck = true;
      entries.forEach(entry => late.add(getPersonKey(entry)));
      if (isNetworkError(error)) {
        drops += 1;
        hasUnanswered = true;
        update({ isOffline: true });
      } else {
        isServerDown = true;
        entries.forEach(entry => skipped.add(getPersonKey(entry)));
      }
    };
    const perform = async ({ entry, step }: PendingStep, mine: Score[]) => {
      try {
        await assertAccount();
        assertTurn();
        store.markWriting(Date.now());
        if ('scores' in step) await removeScores(step.scores, mine);
        else await writeChanges({ ...entry, eventId, judgeId, isSure: unchanged.has(entry.id) }, mine);
        writes.set(entry.id, (writes.get(entry.id) ?? 0) + 1);
        late.delete(getPersonKey(entry));
        succeed();
      } catch (error) {
        if (error instanceof StaleScoreError) unchanged.add(entry.id);
        // Outra aba ou outro celular criou a nota agora: a próxima leitura já a mostra
        else if (error instanceof RepeatedScoreError && !repeated.has(entry.id)) repeated.add(entry.id);
        else await fail(error, [entry]);
      }
    };
    const confirmAll = async (steps: PendingStep[]) => {
      const entries = steps.map(({ entry }) => entry);
      try {
        await assertAccount();
        assertTurn();
        store.markWriting(Date.now());
        await writeConfirmed(steps.flatMap(({ step }) => 'scores' in step ? step.scores : []));
        entries.forEach(({ id }) => writes.set(id, (writes.get(id) ?? 0) + 1));
        succeed();
      } catch (error) {
        await fail(error, entries);
      }
    };

    while (drops < MAX_DROPS) {
      const open = [...new Set(state.waiting.map(({ modalityId }) => modalityId))].flatMap(modalityId => listFirsts(modalityId, skipped));
      if (open.length === 0) break;
      const isLate = ({ entry }: { entry: QueuedScore }) => late.has(getPersonKey(entry));
      const { modalityId } = open.find(entry => !isLate({ entry })) ?? open[0];
      const entries = open.filter(entry => entry.modalityId === modalityId);
      const before = drops;
      try {
        // Todos os juízes só quando é a última leitura desta prova, ou quando a conferência precisa
        const isLast = entries.length <= ROUND && entries.every(({ id }) => writes.has(id));
        const reading = await read(modalityId, needsAll || isLast || entries.some(({ confirmed }) => confirmed));
        const settled = settle(modalityId, skipped, reading, await checkBasis(modalityId, reading.mine));
        needsAll = settled.needsAll;
        if (settled.hasSettled) succeed();

        const writing = settled.steps.filter(({ step }) => step.type !== 'confirm').sort((a, b) => Number(isLate(a)) - Number(isLate(b))).slice(0, ROUND);
        for (let start = 0; start < writing.length && drops <= before && (start === 0 || Date.now() - reading.at < FRESH_MS); start += PARALLEL) {
          await Promise.all(writing.slice(start, start + PARALLEL).map(step => perform(step, reading.mine)));
          settleWriting();
        }
        const confirming = settled.steps.filter(({ step }) => step.type === 'confirm');
        if (writing.length === 0 && confirming.length > 0) {
          await confirmAll(confirming);
          settleWriting();
        }
      } catch (error) {
        await fail(error, entries);
      }
      if (drops === 0) continue;
      if (navigator.onLine === false) break;
      if (drops > before && drops < MAX_DROPS) await pause(DROP_PAUSE_MS);
    }
    update({ isServerDown, isOffline: drops > 0 && listPending().length > 0 });
    if (hasSent) ['score-counts', 'athlete-results'].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  /** Tenta enviar agora. Com um envio no meio, ele olha a fila de novo quando terminar. */
  const wake = (): Promise<void> => {
    store.absorbOld();
    refresh();
    if (run) { isWoken = true; return run; }
    if (listPending().length === 0) return Promise.resolve();
    if (navigator.onLine === false) { wasStuck = true; update({ isOffline: true }); return Promise.resolve(); }
    update({ isSending: true });
    run = takeTurn(`envio-de-marcas:${judgeId}`, async assertTurn => {
      // Com a vez na mão, uma gravação ainda marcada é de uma página que fechou no meio dela
      const settledIn = store.readWriting() + SETTLE_MS - Date.now();
      if (settledIn > 0) await pause(Math.min(settledIn, SETTLE_MS));
      do { isWoken = false; refresh(); await send(assertTurn); } while (isWoken && !state.isOffline);
    }).catch(error => {
      if (error instanceof LostTurnError) return;
      if (!(error instanceof OtherAccountError)) console.error('O envio parou', error);
      wasStuck = true;
      update({ isOffline: true });
    })
      .finally(() => { run = null; update({ isSending: false }); });
    return run;
  };

  const getShown = (modalityId: number) => queryClient.getQueryData<Score[]>(['scores', eventId, modalityId])?.filter(score => score.judgeId === judgeId);
  const getModel = (modalityId: number) => queryClient.getQueryData<ScoringModel | null>(['scoring-model', modalityId]);
  const listOthers = (scores: Score[], score: Score) => scores
    .filter(other => other.judgeId !== score.judgeId && other.heat === score.heat && isOwnedBy(score)(other) && Object.keys(other.values).length > 0).map(getContent);
  /** Guarda os pedidos, cada um contando com o anterior. Devolve os que entraram. */
  const queueAll = (create: ((waiting: QueuedScore[]) => QueueChange[])[]): string[] => {
    let waiting = store.list();
    const changes = create.flatMap(next => {
      const list = next(waiting);
      // Apagar também encerra a marca que ainda esperava
      const last = list.at(-1)?.entry;
      if (last) list.forEach(({ replaces }) => replaces.forEach(id => successors.set(id, last.id)));
      waiting = [...waiting.filter(({ id }) => !list.some(({ replaces }) => replaces.includes(id))), ...list.flatMap(({ entry }) => entry ?? [])];
      return list;
    });
    change(changes);
    void wake();
    return changes.flatMap(({ entry }) => entry && waiting.includes(entry) ? entry.id : []);
  };

  const sender = {
    getState: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    wake,
    add: (marks: NewMark[]) => queueAll(marks.map(mark => waiting => {
      const model = getModel(mark.modalityId);
      // Jogos e xadrez se corrigem pela tabela inteira, e nunca perguntam
      const isTable = !!mark.seen && Object.keys(mark.seen).length === 0;
      const isFinal = getHeats(mark.changes).every(({ heat }) => heat === FINAL_HEAT);
      return [queueMark(waiting, mark, judgeId, getShown(mark.modalityId), model && !isTable ? getBasis(model.fields, mark, isFinal) : undefined)];
    })),
    /** Apaga as notas como a tela as mostrou */
    remove: (scores: Score[], target: Pick<QueuedScore, 'modalityId' | 'modelId' | 'fields'>) =>
      queueAll(scores.map(score => waiting => queueRemoval(waiting, score, target, getShown(target.modalityId)))),
    /** Confere as notas como a tela as mostrou */
    confirm: (scores: Score[], { modalityId }: Pick<QueuedScore, 'modalityId'>) => queueAll(scores.map(score => waiting => {
      const model = getModel(modalityId);
      const kind = model && getRulesKind(model.fields);
      const shown = queryClient.getQueryData<Score[]>(['scores', eventId, modalityId]);
      return [queueConfirmation(waiting, score, {
        modalityId, modelId: model?.id ?? 0,
        ...(kind && !JOINED.includes(kind) && shown && { others: listOthers(shown, score) }),
        ...(model && { basis: getBasis(model.fields, score, score.heat === FINAL_HEAT) }),
      })];
    })),
    /** Desiste destes pedidos. O que já está no sistema continua. */
    discard: (ids: string[]) => change(ids.map(id => ({ replaces: [id] }))),
    /** A resposta de quando o sistema já tem outra coisa: vale só para o que estava em dúvida */
    answer: (ids: string[], keeps: 'mine' | 'saved') => {
      const { refusals } = state.notices;
      change(state.waiting.filter(({ id }) => ids.includes(id)).flatMap(entry => {
        const doubt = refusals[entry.id]?.doubt;
        return doubt ? [keeps === 'mine' ? acceptDoubt(entry, doubt) : dropDoubt(entry, doubt)] : [];
      }));
      void wake();
    },
    /** Tenta de novo também o que o sistema não aceitou */
    retry: () => {
      writes.clear();
      const refused = Object.entries(state.notices.refusals).filter(([, { type }]) => type === 'refused').map(([id]) => id);
      refused.forEach(id => blocked.delete(id));
      writeNotices(notices => ({ ...notices, refusals: Object.fromEntries(Object.entries(notices.refusals).filter(([id]) => !refused.includes(id))) }));
      return wake();
    },
    dismissChange: (modalityId: number) => writeNotices(notices => ({ ...notices, changedModalities: notices.changedModalities.filter(id => id !== modalityId) })),
    /** Como ficaram estes pedidos, sem esperar mais que isto */
    whenSettled: (ids: string[], ms: number) => new Promise<'sent' | 'stored' | 'refused'>(resolve => {
      const check = () => {
        const current = ids.map(id => { let last = id; while (successors.has(last)) last = successors.get(last)!; return last; });
        const left = state.waiting.filter(({ id }) => current.includes(id));
        if (left.length === 0) return finish('sent');
        if (left.some(({ id }) => blocked.has(id))) return finish('refused');
        if (state.isOffline || state.isServerDown || navigator.onLine === false) finish('stored');
      };
      const finish = (result: 'sent' | 'stored' | 'refused') => { clearTimeout(timer); unsubscribe(); resolve(result); };
      const timer = setTimeout(() => finish('stored'), ms);
      const unsubscribe = sender.subscribe(check);
      check();
    }),
  };

  // O que parou na outra vez continua esperando a resposta. O resto do que foi recusado ganha mais uma chance.
  Object.entries(store.readNotices().refusals).forEach(([id, { type }]) => { if (type !== 'refused') blocked.add(id); });
  store.absorbOld();
  refresh();
  window.addEventListener('online', () => { void wake(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void wake(); });
  window.addEventListener('storage', ({ key }) => {
    if (!store.isKey(key)) return;
    const before = state.waiting;
    store.absorbOld();
    refresh();
    // Outra aba enviou: esta ainda não leu o que subiu
    const gone = before.filter(({ id }) => !state.waiting.some(entry => entry.id === id));
    new Set(gone.map(({ modalityId }) => modalityId)).forEach(modalityId => queryClient.invalidateQueries({ queryKey: ['scores', eventId, modalityId] }));
    void wake();
  });
  setInterval(() => { if (!run && listPending().length > 0) void wake(); }, RETRY_MS);
  return sender;
}

export type ScoreSender = ReturnType<typeof createSender>;

const senders = new WeakMap<QueryClient, Map<string, ScoreSender>>();

/** O envio desta conta neste evento. É sempre o mesmo, de qualquer tela que chamar. */
export function getSender(queryClient: QueryClient, judgeId: string, eventId: string): ScoreSender {
  if (!senders.has(queryClient)) senders.set(queryClient, new Map());
  const own = senders.get(queryClient)!;
  const key = `${judgeId}:${eventId}`;
  if (!own.has(key)) own.set(key, createSender(queryClient, judgeId, eventId));
  return own.get(key)!;
}
