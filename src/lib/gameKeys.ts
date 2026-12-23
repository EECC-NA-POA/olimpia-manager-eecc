import type { ScoreChanges } from './api/scores';
import type { FieldValue } from './scoring';

/**
 * Cada jogo (ou rodada do xadrez) é um grupo de campos na linha da pessoa, sempre do lado dela:
 * `j3__resultado`, `j3__placar`... Só este arquivo monta e lê estas chaves.
 */
export type GameField =
  | 'resultado' | 'placar' | 'set1' | 'set2' | 'set3' | 'set4' | 'set5' | 'penaltis' | 'situacao'
  | 'equipe' | 'adversario' | 'lugar' | 'conferida';

export type GameFields = Partial<Record<GameField, FieldValue>>;

const GAME_KEY = /^j(\d+)__(.+)$/;

/** Quem mostra a nota ao atleta junta estes campos por jogo: a chave crua nunca aparece */
export const isGameKey = (key: string) => GAME_KEY.test(key);

/** Número do jogo → os campos dele, sem o prefixo */
export function readGameKeys(values: Record<string, FieldValue>): Map<number, GameFields> {
  const games = new Map<number, GameFields>();
  Object.entries(values).forEach(([key, value]) => {
    const [, number, field] = key.match(GAME_KEY) ?? [];
    if (field) games.set(Number(number), { ...games.get(Number(number)), [field]: value });
  });
  return games;
}

/**
 * Os campos de um jogo como vão para a nota. Nulo apaga, e o que não vem fica como está.
 * Leve sempre `conferida`: um pedido só com nulos é ignorado por `saveChanges`.
 */
export const toGameKeys = (game: number, fields: { [Field in GameField]?: FieldValue | null }): ScoreChanges =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined).map(([field, value]) => [`j${game}__${field}`, value]));

/** O campo `conferida`: 0 ou 1, com a hora do toque no texto. Entre dois juízes, vale o toque mais novo. */
export const toChecked = (isConfirmed: boolean, time: string): FieldValue => ({ value: isConfirmed ? 1 : 0, text: time });

/** Relógio atrasado não pode fazer a correção valer menos do que o erro: o toque é sempre depois do que a tela mostrava */
export function getTouchTime(shown: string | undefined, now: string): string {
  const last = Date.parse(shown ?? '');
  return last >= Date.parse(now) ? new Date(last + 1).toISOString() : now;
}
