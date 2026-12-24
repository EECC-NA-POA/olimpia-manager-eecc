import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, any>;

/** Um banco de mentira, com o mesmo jeito de chamar do cliente de verdade */
const bank = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  nextId: 1,
  account: 'juiz' as string | null,
  /** O banco não deixa mudar nem apagar uma marca: não acusa erro, só não muda */
  keepsMarks: false,
  requests: [] as string[],
  /** Antes de o pedido chegar. Lança: nem chegou. */
  before: (_op: string, _table: string, _rows?: Row[]): void => {},
  /** Já gravado. Lança: a resposta se perdeu. */
  after: (_op: string, _table: string): void => {},
  delay: 5,
}));

class Query implements PromiseLike<any> {
  op = 'select'; payload: any; filters: ((row: Row) => boolean)[] = []; isOne = false; from = 0; to = Infinity;
  constructor(private table: string) {}
  select() { return this; }
  insert(rows: Row | Row[]) { this.op = 'insert'; this.payload = [rows].flat(); return this; }
  update(values: Row) { this.op = 'update'; this.payload = values; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(column: string, value: unknown) { this.filters.push(row => String(row[column]) === String(value)); return this; }
  in(column: string, values: unknown[]) { this.filters.push(row => values.map(String).includes(String(row[column]))); return this; }
  order() { return this; }
  limit() { return this; }
  range(from: number, to: number) { this.from = from; this.to = to; return this; }
  single() { this.isOne = true; return this; }
  then(resolve: any, reject?: any): Promise<any> { return this.run().then(resolve, reject); }
  async run() {
    await new Promise(resolve => setTimeout(resolve, bank.delay));
    bank.requests.push(`${this.op} ${this.table}`);
    try {
      bank.before(this.op, this.table, this.payload);
      const result = this.answer();
      bank.after(this.op, this.table);
      return result;
    } catch (error) {
      return { data: null, error };
    }
  }
  private answer() {
    const rows = bank.tables[this.table] ??= [];
    const found = rows.filter(row => this.filters.every(filter => filter(row)));
    if (!bank.account) return this.op === 'select' ? { data: [], error: null } : { data: null, error: { code: '42501' } };
    if (this.table === 'pontuacoes' && this.op !== 'select' && [...found, ...(this.op === 'insert' ? this.payload : [])].some((row: Row) => row.juiz_id !== bank.account)) {
      return { data: null, error: { code: '42501' } };
    }
    if (this.op === 'insert') {
      const created = this.payload.map((row: Row) => ({ id: bank.nextId++, ...structuredClone(row) }));
      rows.push(...created);
      return { data: this.isOne ? created[0] : created, error: null };
    }
    if (this.op !== 'select' && bank.keepsMarks && this.table === 'tentativas_pontuacao') return { data: [], error: null };
    if (this.op === 'update') found.forEach(row => Object.assign(row, structuredClone(this.payload)));
    if (this.op === 'delete') {
      bank.tables[this.table] = rows.filter(row => !found.includes(row));
      if (this.table === 'pontuacoes') bank.tables.tentativas_pontuacao = bank.tables.tentativas_pontuacao.filter(mark => !found.some(({ id }) => id === mark.pontuacao_id));
    }
    const joined = found.slice(this.from, this.to + 1).map(row => this.table !== 'pontuacoes' ? row
      : { ...row, tentativas_pontuacao: bank.tables.tentativas_pontuacao.filter(({ pontuacao_id }) => pontuacao_id === row.id) });
    return { data: structuredClone(this.isOne ? joined[0] : joined), error: null };
  }
}

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => new Query(table),
    auth: { getSession: async () => ({ data: { session: bank.account ? { user: { id: bank.account } } : null }, error: null }) },
  },
}));

import { applyQueued, fetchScores, type Score, type ScoreChanges, writeChanges } from './api/scores';
import type { NewMark } from './scoreQueue';
import { getSender, type ScoreSender } from './scoreSender';
import { PLAN_KEY } from './scoring';
import { countWaiting } from './waiting';

const EVENT = 'evento';
const RACE = 7;
const time = (text: string) => ({ value: Number(text.replace(',', '')) * 10, text });
const mark = (athleteId: string, changes: ScoreChanges, extra: Partial<NewMark> = {}): NewMark =>
  ({ modalityId: RACE, modelId: 1, fields: [], athleteId, teamId: null, changes, ...extra });
const offline = () => { throw { message: 'TypeError: Failed to fetch', code: '' }; };
const goOffline = () => { bank.before = offline; };
const goOnline = () => { bank.before = () => {}; bank.after = () => {}; };

/** O que está gravado para a pessoa: uma lista por linha do banco, com o valor mais novo de cada campo */
const saved = (athleteId: string, judgeId = 'juiz') => bank.tables.pontuacoes.filter(row => row.atleta_id === athleteId && row.juiz_id === judgeId).map(row =>
  Object.fromEntries(bank.tables.tentativas_pontuacao.filter(({ pontuacao_id }) => pontuacao_id === row.id).map(({ chave_campo, valor_formatado }) => [chave_campo, valor_formatado])));
/** Outro aparelho desta conta grava direto */
const saveElsewhere = async (athleteId: string, changes: ScoreChanges) => {
  const work = fetchScores(EVENT, RACE, 'juiz').then(mine => writeChanges({ eventId: EVENT, judgeId: 'juiz', isSure: true, ...mark(athleteId, changes) }, mine));
  await vi.advanceTimersByTimeAsync(200);
  await work;
};
const saveOtherJudge = (athleteId: string, text: string) => {
  const id = bank.nextId++;
  bank.tables.pontuacoes.push({ id, evento_id: EVENT, modalidade_id: RACE, atleta_id: athleteId, equipe_id: null, juiz_id: 'outro' });
  bank.tables.tentativas_pontuacao.push({ id: bank.nextId++, pontuacao_id: id, chave_campo: 'tempo', valor: 1, valor_formatado: text });
};

let sharedStorage: Map<string, string>;
let room: number;
/** Uma aba: a mesma memória do aparelho, a leitura e o envio dela */
const openTab = () => {
  const queryClient = new QueryClient();
  const sender = getSender(queryClient, 'juiz', EVENT);
  const load = async () => {
    const work = fetchScores(EVENT, RACE);
    await vi.advanceTimersByTimeAsync(50);
    queryClient.setQueryData(['scores', EVENT, RACE], await work);
  };
  /** O que a tela mostra: o que ela leu, com a fila por cima */
  const look = (athleteId: string) => applyQueued(queryClient.getQueryData<Score[]>(['scores', EVENT, RACE]) ?? [], 'juiz', sender.getState().waiting)
    .filter(score => score.athleteId === athleteId);
  return { queryClient, sender, load, look };
};
const wait = (ms = 3000) => vi.advanceTimersByTimeAsync(ms);
const listRefusals = (sender: ScoreSender) => Object.values(sender.getState().notices.refusals);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T12:00:00Z') });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.assign(bank, { tables: { pontuacoes: [], tentativas_pontuacao: [], modelos_modalidade: [] }, nextId: 1, account: 'juiz', keepsMarks: false, requests: [], delay: 5 });
  goOnline();
  sharedStorage = new Map();
  room = Infinity;
  const page = new EventTarget();
  const tell = (key: string) => setTimeout(() => page.dispatchEvent(Object.assign(new Event('storage'), { key })), 1);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => sharedStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (!sharedStorage.has(key) && sharedStorage.size >= room) throw new Error('QuotaExceededError');
      sharedStorage.set(key, value);
      tell(key);
    },
    removeItem: (key: string) => { if (sharedStorage.delete(key)) tell(key); },
    key: (index: number) => [...sharedStorage.keys()][index] ?? null,
    get length() { return sharedStorage.size; },
  });
  vi.stubGlobal('window', { addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page), dispatchEvent: page.dispatchEvent.bind(page) });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  let turn: Promise<unknown> = Promise.resolve();
  vi.stubGlobal('navigator', { onLine: true, locks: { request: (_name: string, _options: object, run: () => Promise<void>) => { const next = turn.then(run); turn = next.catch(() => {}); return next; } } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Enviar', () => {
  it('sobe a marca e só tira da fila depois que a tela já a mostra', async () => {
    const { sender, load, look } = openTab();
    await load();
    const seen: number[] = [];
    sender.subscribe(() => seen.push(look('ana').length));
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(sender.getState().waiting).toEqual([]);
    expect(seen.every(count => count === 1)).toBe(true);
    // Uma leitura antes, a nota, as marcas e uma leitura depois
    expect(bank.requests.slice(1)).toEqual(['select pontuacoes', 'insert pontuacoes', 'insert tentativas_pontuacao', 'select pontuacoes']);
  });

  it('sem internet guarda, e sobe sozinha quando ela volta', async () => {
    goOffline();
    const { sender } = openTab();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(60000);
    expect(sender.getState()).toMatchObject({ isOffline: true, isStored: true });
    expect(countWaiting('juiz')).toEqual({ people: 1, refused: 0, eventIds: [EVENT] });
    // A página fechou e abriu
    goOnline();
    const again = openTab();
    void again.sender.wake();
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(countWaiting('juiz')).toEqual({ people: 0, refused: 0, eventIds: [] });
  });

  it('300 marcas com a internet caindo a cada 10 segundos: chegam todas, nenhuma repetida', async () => {
    const { sender, load } = openTab();
    await load();
    bank.delay = 400;
    const start = Date.now();
    bank.before = () => { if (Math.floor((Date.now() - start) / 10000) % 2) offline(); };
    bank.after = bank.before;
    sender.add(Array.from({ length: 300 }, (_, index) => mark(`pessoa-${index}`, { tempo: time(`${10 + index},5`) })));
    await wait(20 * 60000);
    expect(sender.getState().waiting).toEqual([]);
    expect(bank.tables.pontuacoes).toHaveLength(300);
    expect(Array.from({ length: 300 }, (_, index) => saved(`pessoa-${index}`)).every((rows, index) => rows.length === 1 && rows[0].tempo === `${10 + index},5`)).toBe(true);
  });

  it.each(Array.from({ length: 25 }, (_, seed) => seed))('respostas perdidas ao acaso: fica o último valor de cada pessoa, em uma linha só (sorteio %i)', async seed => {
    let dice = seed + 1;
    const roll = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; };
    const { sender, load } = openTab();
    await load();
    bank.before = () => { if (roll() < 0.15) offline(); };
    bank.after = () => { if (roll() < 0.15) offline(); };
    const last = new Map<string, string>();
    for (let round = 0; round < 12; round += 1) {
      const athleteId = `pessoa-${Math.floor(roll() * 5)}`;
      const text = `${10 + round},${Math.floor(roll() * 9)}`;
      last.set(athleteId, text);
      sender.add([mark(athleteId, { tempo: time(text) })]);
      await wait(Math.floor(roll() * 4000));
    }
    await wait(10 * 60000);
    expect(listRefusals(sender)).toEqual([]);
    expect(sender.getState().waiting).toEqual([]);
    last.forEach((text, athleteId) => expect(saved(athleteId)).toEqual([{ tempo: text }]));
  });

  it.each([0, 60000])('a página recarrega com a nota ainda chegando: espera por ela, e não cria outra (guardada há %i ms)', async age => {
    if (age > 0) goOffline();
    const { sender } = openTab();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    if (age > 0) { await wait(age); goOnline(); }
    // O pedido sai agora, e a página fecha com ele no caminho
    const { locks } = navigator;
    let arrive = () => {};
    let close = () => {};
    const { insert } = Query.prototype;
    Query.prototype.insert = function (this: Query, rows: Row | Row[]) {
      insert.call(this, rows);
      this.run = () => new Promise(resolve => { close = () => resolve({ data: null, error: { message: 'TypeError: Failed to fetch', code: '' } }); arrive = () => { bank.tables.pontuacoes.push({ id: bank.nextId++, ...structuredClone([rows].flat()[0]) }); }; });
      return this;
    };
    void sender.wake();
    await wait(100);
    Query.prototype.insert = insert;
    // Ao recarregar, o navegador diz à página velha que a internet caiu, e ela ainda roda um instante
    close();
    await wait(1);
    vi.clearAllTimers();
    goOnline();
    let turn: Promise<unknown> = Promise.resolve();
    Object.assign(locks, { request: (_name: string, _options: object, run: () => Promise<void>) => { const next = turn.then(run); turn = next.catch(() => {}); return next; } });
    void openTab().sender.wake();
    await wait(2500);
    arrive();
    await wait(5000);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
  });

  it('o servidor falha sempre em uma pessoa: as outras passam', async () => {
    const { sender, load } = openTab();
    await load();
    bank.before = (op, table, rows) => { if (op === 'insert' && table === 'pontuacoes' && rows![0].atleta_id === 'ana') throw { message: 'Bad gateway', code: '' }; };
    sender.add(['ana', 'bia', 'caio', 'davi', 'eva', 'fabio'].map(id => mark(id, { tempo: time('10,50') })));
    await wait(5 * 60000);
    expect(sender.getState()).toMatchObject({ isServerDown: true, isOffline: false });
    expect(sender.getState().waiting.map(({ athleteId }) => athleteId)).toEqual(['ana']);
    expect(bank.tables.pontuacoes).toHaveLength(5);
    goOnline();
    await wait(20000);
    expect(sender.getState()).toMatchObject({ isServerDown: false, waiting: [] });
    expect(sender.getState().doneAt).not.toBeNull();
  });

  it('a conta trocada no meio do envio não grava nada na outra, e a fila espera a dona voltar', async () => {
    const { sender, load } = openTab();
    await load();
    sender.add([mark('ana', { tempo: time('10,50') }), mark('bia', { tempo: time('11,20') })]);
    let count = 0;
    bank.before = () => { count += 1; if (count === 3) bank.account = 'outra'; };
    await wait(60000);
    expect(bank.tables.pontuacoes.every(({ juiz_id }) => juiz_id === 'juiz')).toBe(true);
    expect(sender.getState().waiting.length).toBeGreaterThan(0);
    expect(listRefusals(sender)).toEqual([]);
    bank.account = null;
    await wait(60000);
    expect(sender.getState().waiting.length).toBeGreaterThan(0);
    bank.account = 'juiz';
    await wait(60000);
    expect(sender.getState().waiting).toEqual([]);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(saved('bia')).toEqual([{ tempo: '11,20' }]);
  });

  it('o banco que não deixa mudar uma marca recebe outra, e vale a mais nova', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    bank.keepsMarks = true;
    sender.add([mark('ana', { tempo: time('10,40') })]);
    await wait(10000);
    expect(sender.getState().waiting).toEqual([]);
    expect(look('ana')[0].values.tempo.text).toBe('10,40');
  });

  it('o que o sistema recusa fica guardado, com o motivo, até um toque', async () => {
    const { sender, load } = openTab();
    await load();
    bank.before = op => { if (op === 'insert') throw { code: '42501' }; };
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(60000);
    expect(listRefusals(sender)).toMatchObject([{ type: 'refused', text: 'Você não tem permissão para fazer esta mudança.' }]);
    expect(countWaiting('juiz')).toEqual({ people: 0, refused: 1, eventIds: [EVENT] });
    goOnline();
    await wait(60000);
    expect(sender.getState().waiting).toHaveLength(1);
    void sender.retry();
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(listRefusals(sender)).toEqual([]);
  });
});

describe('O sistema já tem outra coisa', () => {
  const createConflict = async () => {
    const tab = openTab();
    await tab.load();
    goOffline();
    tab.sender.add([mark('ana', { tempo: time('10,50'), raia: { value: 3, text: '3' } })]);
    await wait();
    goOnline();
    await saveElsewhere('ana', { tempo: time('10,70') });
    await wait(20000);
    return tab;
  };

  it('pergunta antes de gravar por cima', async () => {
    const { sender } = await createConflict();
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(listRefusals(sender)).toMatchObject([{ type: 'asked', text: 'Esta pessoa já tem 10,70 no sistema. Aqui está 10,50.' }]);
  });

  it('"Usar a deste celular" grava, mas só contra o valor que a pergunta mostrou', async () => {
    const { sender } = await createConflict();
    await saveElsewhere('ana', { tempo: time('10,90') });
    sender.answer([sender.getState().waiting[0].id], 'mine');
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,90' }]);
    sender.answer([sender.getState().waiting[0].id], 'mine');
    await wait();
    expect(saved('ana')[0].tempo).toBe('10,50');
    expect(sender.getState().waiting).toEqual([]);
  });

  it('"Deixar a do sistema" não muda nada lá', async () => {
    const { sender } = await createConflict();
    sender.answer([sender.getState().waiting[0].id], 'saved');
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('a resposta vale só para o campo em dúvida: o outro sobe', async () => {
    const { sender, load } = openTab();
    await load();
    goOffline();
    sender.add([mark('ana', { salto_1: time('5,10'), salto_2: time('5,30') })]);
    await wait();
    goOnline();
    await saveElsewhere('ana', { salto_1: time('5,00') });
    await wait(20000);
    sender.answer([sender.getState().waiting[0].id], 'saved');
    await wait();
    expect(saved('ana')).toEqual([{ salto_1: '5,00', salto_2: '5,30' }]);
  });

  it('"Não compareceu" não apaga um tempo que este celular não viu', async () => {
    const { sender, load } = openTab();
    await load();
    goOffline();
    sender.add([mark('ana', { tempo: null, sem_resultado: { value: 0, text: 'Não compareceu' } })]);
    await wait();
    goOnline();
    await saveElsewhere('ana', { tempo: time('10,70') });
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('a marca muda entre a leitura e a gravação: não passa por cima', async () => {
    const { sender, load } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    let isDone = false;
    bank.before = op => {
      if (op !== 'update' || isDone) return;
      isDone = true;
      bank.tables.tentativas_pontuacao[0].valor_formatado = '10,70';
    };
    sender.add([mark('ana', { tempo: time('10,40') })]);
    await wait(10000);
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(listRefusals(sender)).toMatchObject([{ type: 'asked' }]);
  });
});

describe('Apagar e conferir', () => {
  it('apagar sem internet some da tela e apaga quando ela volta', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.remove(look('ana'), { modalityId: RACE, modelId: 1, fields: [] });
    await wait();
    expect(look('ana')).toEqual([]);
    expect(saved('ana')).toHaveLength(1);
    goOnline();
    await wait(20000);
    expect(saved('ana')).toEqual([]);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('apagar uma marca que ainda esperava, com a resposta dela perdida, não deixa nada no sistema', async () => {
    const { sender, load, look } = openTab();
    await load();
    let isLost = false;
    bank.after = op => { if (op === 'insert') isLost = true; if (isLost) offline(); };
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait();
    expect(bank.tables.pontuacoes).toHaveLength(1);
    sender.remove(look('ana'), { modalityId: RACE, modelId: 1, fields: [] });
    expect(look('ana')).toEqual([]);
    goOnline();
    await wait(20000);
    expect(bank.tables.pontuacoes).toHaveLength(0);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('não apaga a nota que mudou no sistema: pergunta', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.remove(look('ana'), { modalityId: RACE, modelId: 1, fields: [] });
    await wait();
    goOnline();
    await saveElsewhere('ana', { tempo: time('10,70') });
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(listRefusals(sender)).toMatchObject([{ type: 'asked' }]);
  });

  it('apagar e lançar de novo sobem nesta ordem', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.remove(look('ana'), { modalityId: RACE, modelId: 1, fields: [] });
    sender.add([mark('ana', { tempo: time('10,40') })]);
    await wait();
    expect(look('ana').map(({ values }) => values.tempo.text)).toEqual(['10,40']);
    goOnline();
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,40' }]);
  });

  it('conferir sem internet vira oficial depois das marcas', async () => {
    const { sender, load, look } = openTab();
    await load();
    goOffline();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    sender.confirm(look('ana'), { modalityId: RACE });
    await wait();
    expect(look('ana')[0].values.conferida.value).toBe(1);
    goOnline();
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,50', conferida: 'Sim' }]);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('a nota mudou depois da conferência: não vira oficial', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.confirm(look('ana'), { modalityId: RACE });
    await wait();
    goOnline();
    await saveElsewhere('ana', { tempo: time('10,70') });
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
    expect(listRefusals(sender)).toMatchObject([{ type: 'changed' }]);
  });

  it('corrigir a marca desfaz a conferência que ainda esperava', async () => {
    const { sender, load, look } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.confirm(look('ana'), { modalityId: RACE });
    sender.add([mark('ana', { tempo: time('10,40') })]);
    goOnline();
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,40' }]);
    expect(sender.getState().waiting).toEqual([]);
  });
});

describe('A organização mudou a prova com o celular sem internet', () => {
  const rules = (lane: number) => ({
    id: 1, modalidade_id: RACE, campos_modelo: [
      { id: 1, chave_campo: 'tempo', rotulo_campo: 'Tempo', tipo_input: 'number', obrigatorio: true, ordem_exibicao: 1, metadados: { formato_resultado: 'tempo', modelo: 'race' } },
      { id: 2, chave_campo: PLAN_KEY, rotulo_campo: 'Baterias', tipo_input: 'configuration', obrigatorio: false, ordem_exibicao: 2, metadados: { versao: 1, por_bateria: 8, lugares: [{ id: 'ana', bateria: 1, raia: lane }] } },
    ],
  });
  const open = async () => {
    const tab = openTab();
    await tab.load();
    tab.queryClient.setQueryData(['scoring-model', RACE], { id: 1, fields: rules(3).campos_modelo });
    return tab;
  };

  it('a marca sobe do mesmo jeito, e o aviso fica até o juiz dizer que viu', async () => {
    const { sender } = await open();
    goOffline();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(5 * 60000);
    bank.tables.modelos_modalidade = [rules(5)];
    goOnline();
    await wait(20000);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(sender.getState().notices.changedModalities).toEqual([RACE]);
    sender.dismissChange(RACE);
    expect(sender.getState().notices.changedModalities).toEqual([]);
  });

  it('sem mudança não avisa', async () => {
    const { sender } = await open();
    goOffline();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(5 * 60000);
    bank.tables.modelos_modalidade = [rules(3)];
    goOnline();
    await wait(20000);
    expect(sender.getState().notices.changedModalities).toEqual([]);
  });

  it.each([['a raia mudou', 5, null], ['outro juiz deu outra nota', 3, '10,70'], ['nada mudou', 3, null], ['outro juiz deu a mesma nota', 3, '10,50']])('conferir: %s', async (reason, lane, other) => {
    const { sender, load, look } = await open();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    goOffline();
    sender.confirm(look('ana'), { modalityId: RACE });
    await wait();
    bank.tables.modelos_modalidade = [rules(lane)];
    if (other) saveOtherJudge('ana', other);
    goOnline();
    await wait(20000);
    const isValid = lane === 3 && other !== '10,70';
    expect(saved('ana')[0].conferida, reason).toBe(isValid ? 'Sim' : undefined);
    expect(listRefusals(sender)).toHaveLength(isValid ? 0 : 1);
  });
});

describe('O aparelho', () => {
  const OLD_KEY = `marcas-a-enviar:juiz:${EVENT}`;
  const oldQueue = (athletes: Record<string, ScoreChanges>) => JSON.stringify({ [RACE]: { modelId: 1, fields: [], athletes } });

  it('a fila da versão anterior sobe inteira, sem perguntar', async () => {
    await saveElsewhere('ana', { tempo: time('10,70') });
    sharedStorage.set(OLD_KEY, oldQueue({ ana: { tempo: time('10,50') }, bia: { tempo: time('11,20') } }));
    expect(countWaiting('juiz').people).toBe(2);
    void openTab().sender.wake();
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(saved('bia')).toEqual([{ tempo: '11,20' }]);
    expect(sharedStorage.has(OLD_KEY)).toBe(false);
  });

  it('uma aba antiga aberta escreve no formato dela sem apagar o que a nova guardou', async () => {
    goOffline();
    const { sender } = openTab();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    localStorage.setItem(OLD_KEY, oldQueue({ bia: { tempo: time('11,20') } }));
    await wait();
    localStorage.removeItem(OLD_KEY);
    await wait();
    expect(sender.getState().waiting.map(({ athleteId }) => athleteId)).toEqual(['ana', 'bia']);
    goOnline();
    await wait(20000);
    expect([saved('ana'), saved('bia')]).toEqual([[{ tempo: '10,50' }], [{ tempo: '11,20' }]]);
  });

  it('duas abas lançando juntas: nada some, nada se repete', async () => {
    const [one, two] = [openTab(), openTab()];
    await one.load();
    await two.load();
    for (let index = 0; index < 20; index += 1) {
      one.sender.add([mark(`a${index}`, { tempo: time('10,50') })]);
      two.sender.add([mark(`b${index}`, { tempo: time('11,20') }), mark('junto', { [`salto_${index}`]: time('5,10') })]);
      await wait(37);
    }
    await wait(60000);
    expect(one.sender.getState().waiting).toEqual([]);
    expect(two.sender.getState().waiting).toEqual([]);
    expect(bank.tables.pontuacoes).toHaveLength(41);
    expect(Object.keys(saved('junto')[0])).toHaveLength(20);
  });

  it('sem espaço no aparelho avisa, e envia do mesmo jeito', async () => {
    goOffline();
    const { sender } = openTab();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait();
    room = sharedStorage.size;
    sender.add([mark('bia', { tempo: time('11,20') })]);
    sender.add([mark('ana', { tempo: time('10,40') })]);
    await wait();
    expect(sender.getState().isStored).toBe(false);
    expect(sender.getState().waiting).toHaveLength(2);
    // A correção tomou o lugar da marca velha
    expect([...sharedStorage.values()].join()).toContain('10,40');
    goOnline();
    await wait(20000);
    expect([saved('ana'), saved('bia')]).toEqual([[{ tempo: '10,40' }], [{ tempo: '11,20' }]]);
    expect(sender.getState()).toMatchObject({ isStored: true, waiting: [] });
  });

  it('sem espaço para o aviso, o motivo aparece e um toque reenvia', async () => {
    const { sender, load } = openTab();
    await load();
    bank.before = op => { if (op === 'insert') throw { code: '42501' }; };
    room = 1;
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(60000);
    expect(listRefusals(sender)).toMatchObject([{ type: 'refused' }]);
    goOnline();
    void sender.retry();
    await wait();
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(listRefusals(sender)).toEqual([]);
  });

  it('sem espaço para o aviso, a pergunta aparece', async () => {
    const { sender, load } = openTab();
    await load();
    await saveElsewhere('ana', { tempo: time('10,70') });
    room = 1;
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(60000);
    expect(listRefusals(sender)).toMatchObject([{ type: 'asked' }]);
  });

  it('outra aba não tira o aviso de um pedido que só esta conhece', async () => {
    const one = openTab();
    await one.load();
    bank.before = op => { if (op === 'insert') throw { code: '42501' }; };
    one.sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait();
    openTab();
    await wait(10);
    room = sharedStorage.size;
    one.sender.add([mark('bia', { tempo: time('11,20') })]);
    await wait(60000);
    expect(one.sender.getState().isStored).toBe(false);
    expect(listRefusals(one.sender)).toHaveLength(2);
  });

  it.each([1, 2])('a fila antiga que não coube não volta por cima da correção (%i aba)', async tabs => {
    sharedStorage.set(`marcas-a-enviar:juiz:${EVENT}`, JSON.stringify({ [RACE]: { modelId: 1, fields: [], athletes: { ana: { tempo: time('10,50') }, bia: { tempo: time('11,20') } } } }));
    room = 1;
    goOffline();
    const { sender, look } = openTab();
    await wait();
    sender.add([mark('ana', { tempo: time('10,40') })]);
    await wait();
    expect(look('ana')[0].values.tempo.text).toBe('10,40');
    if (tabs > 1) openTab();
    goOnline();
    await wait(30000);
    expect([saved('ana'), saved('bia')]).toEqual([[{ tempo: '10,40' }], [{ tempo: '11,20' }]]);
    expect([...sharedStorage.keys()]).toEqual([]);
  });
});

describe('Sem navigator.locks, como no iPhone antigo', () => {
  beforeEach(() => { vi.stubGlobal('navigator', { onLine: true }); });

  it('duas abas abertas: uma nota para cada pessoa', async () => {
    const [one, two] = [openTab(), openTab()];
    await one.load();
    await two.load();
    for (let index = 0; index < 8; index += 1) {
      (index % 3 ? one : two).sender.add([mark(`pessoa-${index}`, { tempo: time('10,50') })]);
      await wait(index % 2 ? 5000 : 0);
    }
    await wait(60000);
    expect(bank.tables.pontuacoes).toHaveLength(8);
    expect([one, two].map(({ sender }) => sender.getState().waiting)).toEqual([[], []]);
    expect([...sharedStorage.keys()]).toEqual([]);
  });

  it('a aba que tinha a vez morreu: a outra envia', async () => {
    sharedStorage.set('vez:envio-de-marcas:juiz', JSON.stringify({ tab: 'morta', until: Date.now() + 10000 }));
    const { sender } = openTab();
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(9000);
    expect(saved('ana')).toEqual([]);
    await wait(5000);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
  });

  it('a aba que dormiu enquanto a outra enviava não grava com a leitura velha', async () => {
    const { sender, load } = openTab();
    await load();
    // Depois desta leitura, a outra aba pegou a vez, enviou e já a soltou
    bank.after = (op, table) => {
      if (op !== 'select' || table !== 'pontuacoes') return;
      bank.after = () => {};
      sharedStorage.delete('vez:envio-de-marcas:juiz');
      const row = { id: bank.nextId++, evento_id: EVENT, modalidade_id: RACE, atleta_id: 'ana', equipe_id: null, juiz_id: 'juiz' };
      bank.tables.pontuacoes.push(row);
      bank.tables.tentativas_pontuacao.push({ id: bank.nextId++, pontuacao_id: row.id, chave_campo: 'tempo', valor: 10500, valor_formatado: '10,50' });
    };
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(40000);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
    expect(sender.getState().waiting).toEqual([]);
  });

  it('a aba que dormiu e perdeu a vez não grava mais', async () => {
    const { sender, load } = openTab();
    await load();
    bank.delay = 1000;
    sender.add([mark('ana', { tempo: time('10,50') })]);
    await wait(500);
    sharedStorage.set('vez:envio-de-marcas:juiz', JSON.stringify({ tab: 'outra', until: Date.now() + 10000 }));
    await wait(5000);
    expect(saved('ana')).toEqual([]);
    await wait(30000);
    expect(saved('ana')).toEqual([{ tempo: '10,50' }]);
  });
});

describe('O que a tela diz', () => {
  it.each(['Não compareceu', 'Desclassificado'])('na ficha, "%s" sobre um tempo que ela não viu pergunta, e não diz que salvou', async reason => {
    const { sender, load } = openTab();
    await load();
    await saveElsewhere('ana', { tempo: time('10,70') });
    const ids = sender.add([mark('ana', { tempo: null, sem_resultado: { value: 0, text: reason } }, { isExact: true, seen: { tempo: [null], sem_resultado: [null] } })]);
    const result = sender.whenSettled(ids, 4000);
    await wait(4000);
    expect(await result).toBe('refused');
    expect(listRefusals(sender)[0].text).toBe(`Esta pessoa já tem 10,70 no sistema. Aqui está ${reason}.`);
    sender.answer(ids, 'saved');
    await wait();
    expect(sender.getState().waiting).toEqual([]);
    expect(saved('ana')).toEqual([{ tempo: '10,70' }]);
  });

  it('"Deixar a do sistema" em um salto não perde o outro salto de quem parou', async () => {
    const { sender, load } = openTab();
    await load();
    await saveElsewhere('ana', { salto_1: time('10,70') });
    const ids = sender.add([mark('ana', { salto_1: time('10,50'), salto_2: time('10,40'), sem_resultado: { value: 0, text: 'Não terminou' } }, { isExact: true, seen: { salto_1: [null], salto_2: [null], sem_resultado: [null] } })]);
    await wait(4000);
    sender.answer(ids, 'saved');
    await wait(20000);
    expect(saved('ana')).toEqual([{ salto_1: '10,70', salto_2: '10,40', sem_resultado: 'Não terminou' }]);
  });

  it('o pedido trocado por outro da mesma pessoa só conta como enviado quando o outro chega', async () => {
    const { sender, load } = openTab();
    await load();
    bank.delay = 1500;
    const answers: string[] = [];
    void sender.whenSettled(sender.add([mark('ana', { salto_1: time('10,50') })]), 4000).then(answer => answers.push(answer));
    await wait(500);
    sender.add([mark('ana', { salto_2: time('10,40') })]);
    await wait(3000);
    expect(answers).toEqual([]);
    await wait(1000);
    expect(answers).toEqual(['stored']);
  });

  it('"Deixar a do sistema" com a nota apagada lá desiste também da observação', async () => {
    const { sender, load } = openTab();
    await saveElsewhere('ana', { tempo: time('10,50') });
    await load();
    Object.assign(bank.tables, { pontuacoes: [], tentativas_pontuacao: [] });
    sender.add([mark('ana', { bateria: { value: 1, text: '1' }, tempo: time('10,40') }, { isExact: true, notes: 'vento', seen: { tempo: [time('10,50')] }, seenNotes: [''] })]);
    await wait(5000);
    sender.answer([sender.getState().waiting[0].id], 'saved');
    await wait(20000);
    expect(sender.getState()).toMatchObject({ waiting: [], notices: { refusals: {} } });
    expect(bank.tables.pontuacoes).toEqual([]);
  });

  it('o banco que guarda o número com menos casas não vira pergunta', async () => {
    const { sender, load } = openTab();
    await load();
    bank.before = (_op, table, rows) => { if (table === 'tentativas_pontuacao') [rows ?? []].flat().forEach(row => { if ('valor' in row) row.valor = Math.round(row.valor * 100) / 100; }); };
    sender.add([mark('ana', { peso: { value: 12.345, text: '12,345' } })]);
    await wait(20000);
    expect(sender.getState()).toMatchObject({ waiting: [], notices: { refusals: {} } });
    expect(saved('ana')).toEqual([{ peso: '12,345' }]);
  });
});
