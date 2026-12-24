import type { ScoreChanges } from './api/scores';
import { byOrder, type Doubt, type QueueChange, type QueuedScore, queueMark } from './scoreQueue';
import { MARKS_KEY, OLD_MARKS_KEY } from './waitingKeys';

/**
 * Onde a fila mora no aparelho. O número é o do formato: mudou o formato, muda o número, e a versão
 * que ficou aberta em outra aba não mexe no que não conhece.
 */
const ENTRIES = MARKS_KEY;
const NOTICES = 'avisos-da-fila:1:';
/** Desde quando uma gravação está a caminho do sistema */
const WRITING = 'gravando-da-fila:1:';
/** O formato de antes, com todas as marcas em uma chave só. Uma aba antiga ainda pode escrever nele. */
const OLD = OLD_MARKS_KEY;

/** Por que um pedido não sobe sozinho. Só a pessoa resolve. */
export interface QueueRefusal {
  /** `refused`: o sistema não aceitou. `asked`: ele já tem outra coisa. `changed`: a conferência não vale mais. */
  type: 'refused' | 'asked' | 'changed';
  text: string;
  /** De quem e de qual prova, para a tela dizer mesmo depois que os nomes saírem do aparelho */
  name?: string;
  modality?: string;
  doubt?: Doubt;
}

export interface QueueNotices {
  /** Pedido → por que parou */
  refusals: Record<string, QueueRefusal>;
  /** Provas que a organização mudou enquanto as marcas delas esperavam, até o juiz dizer que conferiu */
  changedModalities: number[];
}

type OldQueue = Record<string, Pick<QueuedScore, 'modelId' | 'fields'> & { athletes: Record<string, ScoreChanges>; teams?: Record<string, number> }>;

const readJson = <T,>(key: string, empty: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? empty;
  } catch {
    return empty;
  }
};

/** Sem espaço ou em aba anônima devolve falso */
const save = (key: string, value: unknown): boolean => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('Falha ao guardar as marcas no aparelho', error);
    return false;
  }
};

const listKeys = (prefix: string) => {
  try {
    return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key): key is string => !!key?.startsWith(prefix));
  } catch {
    return [];
  }
};

const readOld = (judgeId: string, eventId: string) => readJson<OldQueue>(`${OLD}${judgeId}:${eventId}`, {});
const listOld = (queue: OldQueue) => Object.entries(queue).flatMap(([modalityId, { athletes, teams, modelId, fields }]) =>
  Object.entries(athletes ?? {}).map(([athleteId, changes]) => ({
    modalityId: Number(modalityId), modelId, fields: fields ?? [], athleteId, teamId: teams?.[athleteId] ?? null, changes,
  })));

/** Tudo o que espera nesta conta, em todos os eventos, lendo só o aparelho */
export function listStored(judgeId: string): (Pick<QueuedScore, 'modalityId' | 'athleteId'> & { eventId: string; isRefused: boolean })[] {
  const getEventId = (key: string, prefix: string) => key.slice(prefix.length + judgeId.length + 1).split(':')[0];
  const refused = new Set(listKeys(`${NOTICES}${judgeId}:`).flatMap(key => Object.keys(readJson<Partial<QueueNotices>>(key, {}).refusals ?? {})));
  return [
    ...listKeys(`${OLD}${judgeId}:`).flatMap(key => listOld(readJson(key, {})).map(entry => ({ ...entry, eventId: getEventId(key, OLD), isRefused: false }))),
    ...listKeys(`${ENTRIES}${judgeId}:`).flatMap(key => {
      const entry = readJson<QueuedScore | null>(key, null);
      return entry ? [{ ...entry, eventId: getEventId(key, ENTRIES), isRefused: refused.has(entry.id) }] : [];
    }),
  ];
}

/** A fila de uma conta em um evento, no aparelho */
export function createQueueStore(judgeId: string, eventId: string) {
  const prefix = `${ENTRIES}${judgeId}:${eventId}:`;
  const noticesKey = `${NOTICES}${judgeId}:${eventId}`;
  const oldKey = `${OLD}${judgeId}:${eventId}`;
  const writingKey = `${WRITING}${judgeId}:${eventId}`;
  /** O que não coube no aparelho, e o que apagar de lá quando ele sair daqui */
  const loose = new Map<string, { entry: QueuedScore; forget: () => void }>();
  /** Continuam no aparelho só porque o pedido que tomou o lugar deles não coube */
  const replaced = new Set<string>();
  /** Os avisos que não couberam, e os dos pedidos que não couberam: outra aba não conhece esses pedidos, e tiraria o aviso */
  let looseNotices: QueueNotices = { refusals: {}, changedModalities: [] };
  /** Marcas do formato de antes que já vieram, mas continuam lá porque nada coube no lugar */
  const absorbed = new Map<string, { content: string; id: string }>();
  /** Um pedido nunca muda depois de gravado: lido uma vez, está lido */
  const known = new Map<string, QueuedScore>();

  const erase = (id: string) => { localStorage.removeItem(prefix + id); known.delete(id); };

  const list = (): QueuedScore[] => {
    const ids = listKeys(prefix).map(key => key.slice(prefix.length));
    [...known.keys()].filter(id => !ids.includes(id)).forEach(id => known.delete(id));
    ids.filter(id => !known.has(id)).forEach(id => { const entry = readJson<QueuedScore | null>(prefix + id, null); if (entry) known.set(id, entry); });
    return [...[...known.values()].filter(({ id }) => !replaced.has(id)), ...[...loose.values()].map(({ entry }) => entry)].sort(byOrder);
  };

  const put = (entry: QueuedScore, replaces: string[]) => {
    if (save(prefix + entry.id, entry)) return replaces.forEach(remove);
    // Sem espaço para os dois, o de antes sai primeiro, e volta se nem assim couber: melhor a marca velha no aparelho do que nenhuma
    const before = replaces.flatMap(id => { const text = localStorage.getItem(prefix + id); return text ? [[id, text]] : []; });
    before.forEach(([id]) => localStorage.removeItem(prefix + id));
    if (before.length > 0 && save(prefix + entry.id, entry)) return replaces.forEach(remove);
    before.forEach(([id, text]) => { localStorage.setItem(prefix + id, text); replaced.add(id); });
    const forgotten = replaces.flatMap(id => loose.get(id) ?? []);
    replaces.forEach(id => loose.delete(id));
    loose.set(entry.id, { entry, forget: () => { before.forEach(([id]) => { replaced.delete(id); erase(id); }); forgotten.forEach(({ forget }) => forget()); } });
  };
  const remove = (id: string) => {
    const kept = loose.get(id);
    loose.delete(id);
    kept?.forget();
    erase(id);
  };

  /** Traz uma pessoa por vez do formato de antes: fechar a página no meio não perde ninguém */
  const absorbOld = () => {
    const old = listOld(readOld(judgeId, eventId)).map(mark => ({ mark, owner: `${mark.modalityId}:${mark.athleteId}`, content: JSON.stringify(mark.changes) }));
    // Saiu de lá por outra aba, que já a enviou ou corrigiu: mandada daqui, voltaria por cima
    [...absorbed].filter(([owner, { content }]) => !old.some(other => other.owner === owner && other.content === content))
      .forEach(([owner, { id }]) => { absorbed.delete(owner); loose.delete(id); });
    old.forEach(({ mark, owner, content }) => {
      if (absorbed.has(owner) && absorbed.get(owner)!.content === content) return;
      const forget = () => {
        absorbed.delete(owner);
        const queue = readOld(judgeId, eventId);
        const modality = queue[mark.modalityId];
        if (JSON.stringify(modality?.athletes[mark.athleteId]) !== content) return;
        delete modality.athletes[mark.athleteId];
        if (Object.keys(modality.athletes).length === 0) delete queue[mark.modalityId];
        if (Object.keys(queue).length === 0) localStorage.removeItem(oldKey);
        else save(oldKey, queue);
      };
      const { entry, replaces } = queueMark(list(), mark, judgeId, undefined);
      if (save(prefix + entry!.id, entry)) { forget(); replaces.forEach(remove); }
      else {
        absorbed.set(owner, { content, id: entry!.id });
        loose.set(entry!.id, { entry: entry!, forget: () => { forget(); replaces.forEach(remove); } });
      }
    });
  };

  return {
    list,
    absorbOld,
    /** Grava primeiro o novo e só depois tira o que ele substitui */
    change: (changes: QueueChange[]) => {
      changes.forEach(({ entry, replaces }) => { if (entry) put(entry, replaces); else replaces.forEach(remove); });
      // Pode ter aberto espaço para o que ficou de fora
      [...loose.values()].forEach(({ entry, forget }) => { if (save(prefix + entry.id, entry)) { loose.delete(entry.id); forget(); } });
    },
    isStored: () => loose.size === 0,
    readNotices: (): QueueNotices => {
      const { refusals, changedModalities }: QueueNotices = { refusals: {}, changedModalities: [], ...readJson<Partial<QueueNotices>>(noticesKey, {}) };
      return { refusals: { ...refusals, ...looseNotices.refusals }, changedModalities: [...new Set([...changedModalities, ...looseNotices.changedModalities])] };
    },
    writeNotices: ({ refusals, changedModalities }: QueueNotices) => {
      const pick = (isLoose: boolean) => Object.fromEntries(Object.entries(refusals).filter(([id]) => loose.has(id) === isLoose));
      const kept = { refusals: pick(false), changedModalities };
      looseNotices = { refusals: pick(true), changedModalities: [] };
      if (Object.keys(kept.refusals).length === 0 && changedModalities.length === 0) localStorage.removeItem(noticesKey);
      else if (!save(noticesKey, kept)) {
        // O que está lá é de antes desta mudança, e voltaria na próxima leitura
        localStorage.removeItem(noticesKey);
        looseNotices = { refusals, changedModalities };
      }
    },
    /** Se a página fechar no meio de uma gravação, a próxima sabe que uma nota ainda pode estar chegando */
    markWriting: (at: number | null) => { if (at) save(writingKey, at); else localStorage.removeItem(writingKey); },
    readWriting: () => readJson(writingKey, 0),
    /** Outra aba mexeu nesta fila */
    isKey: (key: string | null) => key === null || key.startsWith(prefix) || key === noticesKey || key === oldKey,
  };
}
