import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score } from '../api/scores';
import { describePoints } from '../boardGames';
import type { Player } from '../games';
import { chooseScore, getRaceScores, getRunnerId } from '../heats';
import { joinNames } from '../text';
import { DISQUALIFIED, type FieldValue, formatSaved, getFieldFormat, isConfirmed, MISSED, parseTime, SITUATION_KEY } from '../scoring';
import type { ModalityHints } from '../scoringTemplates';
import { t } from '@/i18n/t';

export interface RankingInput {
  modality: ModalityHints;
  fields: CampoModelo[];
  /** Quem compete hoje: o que `useEntrants` devolve */
  entrants: Player[];
  /** De todos os juízes, da mais antiga para a mais nova */
  scores: Score[];
}

export interface Ranked {
  id: string;
  /** Empate repete a colocação e pula a seguinte: 1, 2, 2, 4 */
  place: number;
  /** "12,4 s", "4,35 m", "3 vitórias" */
  result: string;
  /** O que desempatou, ou de que jogo é o placar */
  detail?: string;
  isConfirmed: boolean;
  /** Ainda tem tentativa, série ou jogo pela frente */
  isOpen?: boolean;
}

export interface Unranked {
  id: string;
  /** O motivo, ou o que falta */
  text?: string;
  isConfirmed?: boolean;
}

/** O que cada jeito de ganhar descobre. Quem compete fica em uma lista só. */
export interface Findings {
  ranked: Ranked[];
  /** Resultados que não batem: de juízes diferentes, ou do mesmo */
  doubts: Unranked[];
  /** Ainda sem resultado */
  missing: Unranked[];
  /** Acabou sem resultado que valha */
  out: Unranked[];
  /** Com resultado e sem número: nos jogos, quem parou antes do pódio, da última fase para a primeira */
  groups?: { title: string; people: Unranked[] }[];
  /** O que falta para acabar, quando não é só o resultado de cada um */
  progress?: string[];
  /** Quando o juiz confere jogos, e não pessoas: "2 jogos" */
  unconfirmed?: string;
  /** No mata-mata os dois terceiros não são um empate */
  hasNoTies?: boolean;
  /** O que a conta não resolve, além do empate: "Sem 1º lugar" */
  notice?: { title: string; text: string };
}

export type Ranker = (input: RankingInput) => Findings;
export type Values = Score['values'];

/** Uma linha gravada */
export interface Note {
  values: Values;
  isConfirmed: boolean;
}

export interface Notes {
  /** Todas as linhas: quem lê compara, porque o mesmo juiz pode ter lançado duas vezes, ou corrigido só parte da equipe */
  results: Note[];
  /** Por que não há resultado. Falta marcada por um juiz não vale contra o que outro lançou, desclassificação vale. */
  situation?: string;
  isConfirmed: boolean;
}

export function readNotes(scores: Score[], hasResult: (values: Values) => boolean): Notes {
  // Na equipe, cada pessoa guarda a mesma nota, que só está conferida quando todas estão
  const notes = scores.map(({ values, judgeId, heat }): Note => ({
    values, isConfirmed: scores.every(other => other.judgeId !== judgeId || other.heat !== heat || isConfirmed(other.values)),
  }));
  const results = notes.filter(({ values }) => !values[SITUATION_KEY] && hasResult(values));
  const situations = notes.flatMap(({ values }) => values[SITUATION_KEY]?.text ?? []);
  const situation = situations.find(text => text === DISQUALIFIED)
    ?? (results.length > 0 ? undefined : situations.find(text => text !== MISSED) ?? situations[0]);
  const used = situation ? notes.filter(({ values }) => values[SITUATION_KEY]?.text === situation) : results;
  return { results, situation, isConfirmed: used.some(note => note.isConfirmed) };
}

/** As notas de cada um que compete. A de quem saiu da modalidade, ou de equipe apagada, não conta. */
export function groupScores({ entrants, scores }: RankingInput): Map<string, Score[]> {
  const own = new Map(entrants.map(({ id }): [string, Score[]] => [id, []]));
  getRaceScores(scores, entrants).forEach(score => own.get(getRunnerId(score))!.push(score));
  return own;
}

/** Os valores diferentes que os juízes lançaram em um campo. Tempo se compara pelo texto: até 12/2026 o número podia ir errado. */
export function listValues(notes: { values: Values }[], field: CampoModelo): string[] {
  const saved = notes.flatMap(({ values }) => values[field.chave_campo] ?? []);
  const getNumber = ({ value, text }: FieldValue) => (getFieldFormat(field) === 'tempo' ? parseTime(text) : null) ?? value;
  return [...new Map(saved.map(value => [getNumber(value), formatSaved(field, value.text)])).values()];
}

/** "1ª tentativa: 4,35 m e 4,53 m" */
export const describeDoubt = (values: string[], what = t('Resultados diferentes')) => `${what}: ${joinNames(values)}`;

/** Um resultado só para cada um: na corrida, na regra antiga e onde o juiz lançou o total */
export function listResults(input: RankingInput, field: CampoModelo) {
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const entries: { id: string; score: Score; saved: FieldValue; isConfirmed: boolean }[] = [];
  const getSaved = ({ values }: Score) => values[field.chave_campo];
  groupScores(input).forEach((scores, id) => {
    const { results, situation, isConfirmed } = readNotes(scores, values => !!values[field.chave_campo]);
    const values = listValues(results, field);
    if (situation) findings.out.push({ id, text: situation, isConfirmed });
    else if (values.length === 0) findings.missing.push({ id });
    else if (values.length > 1) findings.doubts.push({ id, text: describeDoubt(values) });
    else {
      const score = chooseScore(scores.filter(getSaved));
      entries.push({ id, score, saved: getSaved(score), isConfirmed });
    }
  });
  return { findings, entries };
}

/** Na coluna dos resultados, zero também é número: "0 pontos" */
export const formatPoints = (points: number) => points === 0 ? t('0 pontos') : describePoints(points);

/** Do melhor para o pior */
export const placeBy = <T>(entries: T[], compare: (a: T, b: T) => number): (T & { place: number })[] =>
  entries.map(entry => ({ ...entry, place: 1 + entries.filter(other => compare(other, entry) < 0).length }))
    .sort((a, b) => a.place - b.place);

/** Com quem se comparar: o primeiro que vem depois desta colocação. `sorted`: do melhor para o pior. */
export const findNext = <T extends { place: number }>(sorted: T[], place: number) => sorted.find(other => other.place > place);
