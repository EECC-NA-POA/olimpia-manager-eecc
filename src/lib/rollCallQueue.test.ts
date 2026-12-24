import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceStatus, RollCallDetails } from './api/attendance';

const USER = 'monitor';
const EVENT = 'evento';

/** Banco de mentira: `drops` diz o que acontece com cada pedido de gravação, na ordem */
const db = vi.hoisted(() => ({
  calls: new Map<string, object>(),
  marks: new Map<string, string>(),
  drops: [] as ('antes' | 'depois' | 'recusa' | null)[],
  requests: [] as string[],
  isDown: false,
  onRequest: null as ((name: string) => void) | null,
}));

vi.mock('./supabase', () => ({ AUTH_STORAGE_KEY: 'conta' }));
vi.mock('./api/attendance', async () => {
  const { ActionError } = await import('./api/actionErrors');
  const read = (name: string) => {
    db.requests.push(name);
    db.onRequest?.(name);
    if (db.isDown) throw new TypeError('Failed to fetch');
  };
  const write = (name: string, apply: () => void) => {
    read(name);
    const drop = db.drops.shift();
    if (drop === 'antes') throw new TypeError('Failed to fetch');
    if (drop === 'recusa') throw Object.assign(new Error('negado'), { code: '42501' });
    apply();
    if (drop === 'depois') throw new TypeError('Failed to fetch');
  };
  return {
    createGoneError: () => new ActionError('excluída'),
    fetchRollCallDetails: async (id: string) => { read('ler chamada'); return db.calls.get(id) ?? null; },
    fetchMarks: async ([id]: string[]) => {
      read('ler presenças');
      return [...db.marks].filter(([key]) => key.startsWith(id)).map(([key, status]) => ({ rollCallId: id, athleteId: key.split('/')[1], status }));
    },
    saveRollCallDetails: async ({ id, isNew, details }: { id: string; isNew: boolean; details: object }) =>
      write(isNew ? 'criar' : 'mudar', () => { db.calls.set(id, { ...details }); }),
    saveMarks: async (id: string, _user: string, marks: { athleteId: string; status: string }[]) =>
      write('presenças', () => marks.forEach(({ athleteId, status }) => db.marks.set(`${id}/${athleteId}`, status))),
  };
});

const queue = await import('./rollCallQueue');

let canStore = true;
const storage = Object.create({
  getItem(key: string) { return Object.keys(this).includes(key) ? this[key] : null; },
  setItem(key: string, value: string) { if (!canStore) throw new Error('cheio'); this[key] = value; },
  removeItem(key: string) { delete this[key]; },
});

const DETAILS: RollCallDetails = { start: '2026-12-24T08:00:00-03:00', end: null, description: '', notes: '' };
const representation = { id: 'rep', userId: USER, modalityId: 1, modalityName: 'Vôlei', category: null, branchId: 'sede', branchName: 'Sede' };

type Marks = Record<string, AttendanceStatus>;
const save = (id: string, marks: Marks, changes: Partial<Parameters<typeof queue.keepRollCall>[1]> = {}, details = DETAILS) =>
  queue.keepRollCall(USER, {
    eventId: EVENT, isNew: true, shownDetails: null, shown: {}, marks, ...changes,
    rollCall: { id, representation, createdBy: USER, creatorName: 'Nome de Alguém', ...details },
  });
const correct = (id: string, shown: Marks, marks: Marks) => save(id, marks, { isNew: false, shown });
const send = () => queue.sendRollCalls(USER);
const getMarks = (id: string) => Object.fromEntries([...db.marks].filter(([key]) => key.startsWith(id)).map(([key, status]) => [key.split('/')[1], status]));
const getOnly = () => { const [only, ...others] = queue.listRollCalls(USER); expect(others).toEqual([]); return only; };

beforeEach(() => {
  Object.keys(storage).forEach(key => delete storage[key]);
  canStore = true;
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', { onLine: true });
  storage.conta = JSON.stringify({ user: { id: USER } });
  db.calls.clear();
  db.marks.clear();
  Object.assign(db, { drops: [], requests: [], isDown: false, onRequest: null });
});

describe('com internet', () => {
  it('chamada nova: dois pedidos, e nada fica no aparelho', async () => {
    save('a', { ana: 'presente', bia: 'ausente' });
    expect(await send()).toBe(1);
    expect(db.requests).toEqual(['criar', 'presenças']);
    expect(getMarks('a')).toEqual({ ana: 'presente', bia: 'ausente' });
    expect(queue.listRollCalls(USER)).toEqual([]);
  });

  it('correção: só o que mudou, em um pedido', async () => {
    correct('a', { ana: 'ausente' }, { ana: 'presente' });
    await send();
    expect(db.requests).toEqual(['presenças']);
  });
});

describe('sem internet', () => {
  it('duas chamadas da mesma modalidade continuam duas', async () => {
    db.isDown = true;
    save('a', { ana: 'presente' });
    await send();
    save('b', { ana: 'ausente' });
    await send();
    expect(queue.countWaitingRollCalls(USER)).toBe(2);
    db.isDown = false;
    expect(await send()).toBe(2);
    expect([...db.calls.keys()].sort()).toEqual(['a', 'b']);
    expect([getMarks('a'), getMarks('b')]).toEqual([{ ana: 'presente' }, { ana: 'ausente' }]);
  });

  it('não guarda o nome de ninguém', () => {
    save('a', { ana: 'presente' });
    expect(JSON.stringify(storage)).not.toContain('Nome de Alguém');
  });

  it('diz se falta internet ou se o sistema não respondeu', async () => {
    db.isDown = true;
    save('a', {});
    await send();
    expect(queue.getRollCallQueueState().problem).toBe('noAnswer');
    vi.stubGlobal('navigator', { onLine: false });
    await send();
    expect(queue.getRollCallQueueState()).toMatchObject({ problem: 'offline', isSending: false });
  });
});

describe('resposta perdida', () => {
  it.each([
    ['ao criar, antes de chegar', ['antes']],
    ['ao criar, depois de gravar', ['depois']],
    ['nas presenças, antes de chegar', [null, 'antes']],
    ['nas presenças, depois de gravar', [null, 'depois']],
  ] as const)('%s: sobe inteira, uma vez só', async (_name, drops) => {
    db.drops = [...drops];
    save('a', { ana: 'presente', bia: 'atrasado' });
    expect(await send()).toBe(0);
    expect(queue.countWaitingRollCalls(USER)).toBe(1);
    expect(await send()).toBe(1);
    expect(db.calls.size).toBe(1);
    expect(getMarks('a')).toEqual({ ana: 'presente', bia: 'atrasado' });
    expect(queue.listRollCalls(USER)).toEqual([]);
  });

  it('quem foi desmarcado depois do envio vai como ausente', async () => {
    db.drops = [null, 'depois'];
    save('a', { rui: 'presente' });
    await send();
    correct('a', { rui: 'presente' }, { rui: 'ausente' });
    await send();
    expect(getMarks('a')).toEqual({ rui: 'ausente' });
    expect(queue.listRollCalls(USER)).toEqual([]);
  });

  it('duas correções seguidas da mesma pessoa: vale a última', async () => {
    db.calls.set('a', DETAILS);
    db.marks.set('a/rui', 'ausente');
    db.drops = ['depois', 'antes'];
    correct('a', { rui: 'ausente' }, { rui: 'presente' });
    await send();
    correct('a', { rui: 'ausente' }, { rui: 'atrasado' });
    await send();
    expect(getMarks('a')).toEqual({ rui: 'presente' });
    await send();
    expect(getMarks('a')).toEqual({ rui: 'atrasado' });
    expect(queue.listRollCalls(USER)).toEqual([]);
  });

  it('a mudança na data da própria pessoa não é descartada', async () => {
    db.drops = ['depois'];
    save('a', {});
    await send();
    save('a', {}, { isNew: false, shownDetails: DETAILS }, { ...DETAILS, notes: 'Veio o João' });
    await send();
    expect(db.calls.get('a')).toMatchObject({ notes: 'Veio o João' });
    expect(queue.listRollCalls(USER)).toEqual([]);
  });
});

describe('outra pessoa mudou depois', () => {
  it('a presença fica a do sistema, o resto sobe, e a pessoa é avisada', async () => {
    db.drops = [null, 'antes'];
    db.calls.set('a', DETAILS);
    db.marks.set('a/ana', 'ausente').set('a/bia', 'ausente');
    db.isDown = true;
    correct('a', { ana: 'ausente', bia: 'ausente' }, { ana: 'presente', bia: 'presente' });
    await send();
    db.isDown = false;
    db.drops = [];
    db.marks.set('a/ana', 'atrasado');
    expect(await send()).toBe(1);
    expect(getMarks('a')).toEqual({ ana: 'atrasado', bia: 'presente' });
    expect(getOnly().overruled).toEqual({ marks: { ana: 'presente' }, details: {} });
    expect(queue.countWaitingRollCalls(USER)).toBe(0);
  });

  it('chamada nova reenviada não põe a descrição antiga por cima da nova', async () => {
    db.drops = [null, 'antes'];
    save('a', { ana: 'presente' });
    await send();
    db.calls.set('a', { ...DETAILS, start: '2026-12-24T11:00:00+00:00', description: 'Arrumada pela organização' });
    await send();
    expect(db.requests).not.toContain('mudar');
    expect(db.calls.get('a')).toMatchObject({ description: 'Arrumada pela organização' });
    expect(getMarks('a')).toEqual({ ana: 'presente' });
  });
});

describe('recusa', () => {
  it('fica guardada com o motivo, não sobe sozinha e não segura as outras', async () => {
    db.drops = ['recusa'];
    save('a', { ana: 'presente' });
    save('b', { ana: 'presente' });
    expect(await send()).toBe(1);
    expect(getOnly()).toMatchObject({ rollCall: { id: 'a' }, refusal: 'Você não tem permissão para fazer esta mudança.' });
    expect(queue.countWaitingRollCalls(USER)).toBe(0);
    expect(await send()).toBe(0);
    queue.reopenRollCall(USER, getOnly());
    expect(await send()).toBe(1);
    expect(getMarks('a')).toEqual({ ana: 'presente' });
  });

  it('correção de chamada excluída diz que ela foi excluída', async () => {
    db.isDown = true;
    correct('a', { ana: 'ausente' }, { ana: 'presente' });
    await send();
    db.isDown = false;
    await send();
    expect(getOnly().refusal).toBe('excluída');
    expect(db.marks.size).toBe(0);
  });
});

describe('aparelho e conta', () => {
  it('o que foi corrigido durante o envio também sobe', async () => {
    save('a', { ana: 'presente' });
    db.onRequest = name => {
      if (name !== 'presenças') return;
      db.onRequest = null;
      correct('a', {}, { ana: 'atrasado' });
    };
    expect(await send()).toBe(1);
    expect(getMarks('a')).toEqual({ ana: 'atrasado' });
  });

  it('sem espaço, a chamada vale enquanto o site estiver aberto', async () => {
    canStore = false;
    save('a', { ana: 'presente' });
    expect(queue.getRollCallQueueState().isStored).toBe(false);
    expect(queue.countWaitingRollCalls(USER)).toBe(1);
    expect(await send()).toBe(1);
    expect(getMarks('a')).toEqual({ ana: 'presente' });
    expect(queue.getRollCallQueueState().isStored).toBe(true);
  });

  it('quem saiu da conta no meio não perde a chamada', async () => {
    db.drops = ['antes'];
    correct('a', { ana: 'ausente' }, { ana: 'presente' });
    await send();
    // Para quem não tem conta o banco responde vazio, como se a chamada não existisse
    db.onRequest = () => { delete storage.conta; };
    expect(await send()).toBe(0);
    expect(getOnly().refusal).toBeUndefined();
    expect(queue.countWaitingRollCalls(USER)).toBe(1);
  });

  it('a chamada de outra conta não sobe por esta', async () => {
    save('a', { ana: 'presente' });
    storage.conta = JSON.stringify({ user: { id: 'outra' } });
    expect(await queue.sendRollCalls('outra')).toBe(0);
    expect(await send()).toBe(0);
    expect(db.requests).toEqual([]);
  });
});

describe('na lista', () => {
  it('a que espera e a do sistema aparecem uma vez só', () => {
    save('a', { ana: 'presente' });
    const [waiting] = queue.listRollCalls(USER);
    const saved = { id: 'a', representation, createdBy: USER, creatorName: 'Bia', ...DETAILS };
    expect(queue.overlayRollCalls([saved], [waiting])).toEqual([saved]);
    expect(queue.overlayMarks([{ rollCallId: 'a', athleteId: 'ana', status: 'ausente' }], waiting)).toEqual([{ rollCallId: 'a', athleteId: 'ana', status: 'presente' }]);
  });
});
