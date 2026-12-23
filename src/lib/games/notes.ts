import type { Score } from '../api/scores';
import { type GameField, type GameFields, readGameKeys } from '../gameKeys';
import { abbreviateName } from '../names';
import { joinNames } from '../text';
import { DISQUALIFIED, type FieldValue, MISSED } from '../scoring';
import { type GameRules, getWalkover, type Pair, type Side, toPair } from '../sports';
import { FIRST_EXTRA } from './plan';

/** Por que o jogo não foi até o fim: ninguém veio, desistiu no meio ou foi desclassificado */
export type Reason = 'missed' | 'gaveUp' | 'disqualified';

/** Como o jogo acabou. Todo par é na ordem [primeiro, segundo] de quem jogou. */
export interface Outcome {
  /** Nulo no empate e, com `reason`, quando os dois perderam */
  winner: Side | null;
  /** Sets, gols, pontos ou puxadas. Na luta, quanto vale o golpe. */
  score: Pair;
  /** Os pontos de cada set, quando o juiz tinha todos */
  sets?: Pair[];
  penalties?: Pair;
  /** O golpe que ganhou a luta */
  move?: string;
  reason?: Reason;
}

/** Um jogo lançado, na versão de um juiz */
export interface PlayedGame extends Outcome {
  number: number;
  /** Quem jogou. O segundo fica vazio se a nota não diz e o jogo não está no plano. */
  ids: [string, string];
  judgeId: string | null;
  isConfirmed: boolean;
  /** A hora do toque, em ISO */
  time: string;
}

/** O que o motor precisa de quem compete: serve o que `useEntrants` devolve */
export interface Player {
  id: string;
  name: string;
  number?: string;
  members?: { athleteId: string; name: string }[];
}

const SITUATIONS: Record<Reason, { winner: string; loser: string; move: string }> = {
  missed: { winner: 'W.O.', loser: MISSED, move: 'W.O.' },
  gaveUp: { winner: 'Adversário desistiu', loser: 'Desistiu', move: 'Desistência' },
  disqualified: { winner: 'Adversário desclassificado', loser: DISQUALIFIED, move: 'Desclassificação' },
};
const SETS = ['set1', 'set2', 'set3', 'set4', 'set5'] as const;

const flip = ([a, b]: Pair): Pair => [b, a];
/** O mesmo jogo visto do outro lado */
export const flipOutcome = <T extends Outcome>({ winner, score, sets, penalties, ...others }: T) => ({
  ...others,
  winner: winner === null ? null : winner === 0 ? 1 : 0,
  score: flip(score),
  ...(sets && { sets: sets.map(flip) }),
  ...(penalties && { penalties: flip(penalties) }),
}) as T;

const toScore = (pair: Pair): FieldValue => ({ value: pair[0], text: pair.join(' x ') });
const readPair = (field: FieldValue | undefined): Pair | undefined => {
  const [, own, other] = field?.text.match(/^(\d+) x (\d+)$/) ?? [];
  return own ? [Number(own), Number(other)] : undefined;
};

/** Sempre do lado de quem recebe a nota */
export function toFields({ sport }: GameRules, { winner, score, sets, penalties, move, reason }: Outcome): { [Field in GameField]?: FieldValue | null } {
  const isLostByBoth = winner === null && !!reason;
  return {
    resultado: winner === 0 ? { value: 1, text: 'Vitória' } : winner === null && !reason ? { value: 0.5, text: 'Empate' } : { value: 0, text: 'Derrota' },
    placar: sport.moves && !isLostByBoth ? { value: score[0], text: move ?? SITUATIONS[reason!].move } : toScore(score),
    ...Object.fromEntries(SETS.map((key, index) => [key, sets?.[index] ? toScore(sets[index]) : null])),
    penaltis: penalties ? toScore(penalties) : null,
    situacao: reason ? { value: 0, text: SITUATIONS[reason][winner === 0 ? 'winner' : 'loser'] } : null,
  };
}

/** O jogo inteiro se refaz com a linha de uma pessoa só */
function readOutcome(rules: GameRules, { resultado, placar, penaltis, situacao, ...fields }: GameFields): Outcome {
  const reason = (Object.keys(SITUATIONS) as Reason[]).find(key => situacao && [SITUATIONS[key].winner, SITUATIONS[key].loser].includes(situacao.text));
  const saved = readPair(placar);
  // Quem perde por W.O. sozinho tem o placar do outro na nota: "0 x 2"
  const isLostByBoth = !!reason && saved?.[0] === 0 && saved[1] === 0;
  const winner: Side | null = resultado!.value === 1 ? 0 : resultado!.value === 0 && !isLostByBoth ? 1 : null;
  const { moves } = rules.sport;
  if (moves && winner !== null && !reason) {
    return { winner, score: toPair(winner, moves.find(({ label }) => label === placar?.text)?.value ?? 0, 0), move: placar?.text };
  }
  const sets = SETS.flatMap(key => readPair(fields[key]) ? [readPair(fields[key])!] : []);
  return {
    winner,
    score: saved ?? (winner === null ? [0, 0] : getWalkover(rules, winner).score),
    ...(sets.length > 0 && { sets }),
    // A regra pode ter virado outro jogo depois, e nem todo jogo tem desempate
    ...(penaltis && rules.sport.tieLabel && { penalties: readPair(penaltis) }),
    ...(reason && { reason }),
  };
}

/** De quem é a linha: a equipe em que jogou ou a pessoa */
export const getLineId = (athleteId: string, { equipe }: GameFields) => equipe ? String(equipe.value) : athleteId;

/** Os jogos lançados, um por juiz e número. No avulso, um por juiz, número e par. Jogo sem resultado foi apagado, ou só tem lugar marcado. */
export function readGames(rules: GameRules, scores: Pick<Score, 'athleteId' | 'judgeId' | 'values'>[], players: Player[]): PlayedGame[] {
  const lines = scores.flatMap(({ athleteId, judgeId, values }) => [...readGameKeys(values)].map(([number, fields]) => (
    { number, judgeId, fields, id: getLineId(athleteId, fields), time: fields.conferida?.text ?? '' }
  ))).filter(({ number, fields }) => number < FIRST_EXTRA || fields.resultado);
  const versions = new Map<string, typeof lines>();
  lines.forEach(line => versions.set(`${line.judgeId}:${line.number}`, [...(versions.get(`${line.judgeId}:${line.number}`) ?? []), line]));
  const readVersion = (version: typeof lines): PlayedGame[] => {
    // Quem saiu da equipe, ou entrou por engano, pode ter ficado com uma linha velha: vale o último toque deste juiz
    const time = version.reduce((last, line) => line.time > last ? line.time : last, '');
    const current = version.filter(line => line.time === time && line.fields.resultado);
    if (current.length === 0) return [];
    const [{ number, judgeId, fields, id }] = current;
    const rival = fields.adversario?.value;
    const known = rival && (fields.equipe ? String(rival) : players.find(player => Number(player.number) === rival)?.id);
    const other = known || current.find(line => line.id !== id)?.id;
    const game: PlayedGame = { number, judgeId, time, ids: [id, other ?? ''], isConfirmed: fields.conferida?.value === 1, ...readOutcome(rules, fields) };
    // Avulsos criados ao mesmo tempo têm o mesmo número, e quem confere fica com os dois
    return number < FIRST_EXTRA ? [game] : [game, ...readVersion(version.filter(line => !game.ids.includes(line.id)))];
  };
  return [...versions.values()].flatMap(readVersion);
}

/** Em cima, a que vale: a conferida e, entre iguais, a do toque mais novo */
export const byWeight = (a: PlayedGame, b: PlayedGame) => Number(b.isConfirmed) - Number(a.isConfirmed) || b.time.localeCompare(a.time);

/** A dupla de raquete aparece pelos nomes dos dois, e pede o verbo no plural */
export const isNamedPair = ({ sport }: GameRules, { members }: Player) => sport.family !== 'court' && members?.length === 2;

/** "Ana L.", "Ana L. e Bia R." na dupla de raquete, ou o nome da equipe */
export const getPlayerName = ({ sport }: GameRules, { name, members }: Player) =>
  !members ? abbreviateName(name)
    : sport.family !== 'court' && [1, 2].includes(members.length) ? joinNames(members.map(member => abbreviateName(member.name))) : name;
