import type { Score, ScoreChanges } from '../api/scores';
import { type GameField, type GameFields, getTouchTime, readGameKeys, toChecked, toGameKeys } from '../gameKeys';
import { abbreviateName, joinNames } from '../names';
import { DISQUALIFIED, type FieldValue, MISSED } from '../scoring';
import { type GameRules, getWalkover, type Pair, type Side, toPair } from '../sports';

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
function toFields({ sport }: GameRules, { winner, score, sets, penalties, move, reason }: Outcome): { [Field in GameField]?: FieldValue | null } {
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
    ...(penaltis && { penalties: readPair(penaltis) }),
    ...(reason && { reason }),
  };
}

/** Os jogos lançados, um por juiz e número. Jogo sem resultado foi apagado, ou só tem lugar marcado. */
export function readGames(rules: GameRules, scores: Pick<Score, 'athleteId' | 'judgeId' | 'values'>[], players: Player[]): PlayedGame[] {
  const lines = scores.flatMap(({ athleteId, judgeId, values }) => [...readGameKeys(values)].map(([number, fields]) => (
    { number, judgeId, fields, id: fields.equipe ? String(fields.equipe.value) : athleteId, time: fields.conferida?.text ?? '' }
  )));
  const versions = new Map<string, typeof lines>();
  lines.forEach(line => versions.set(`${line.judgeId}:${line.number}`, [...(versions.get(`${line.judgeId}:${line.number}`) ?? []), line]));
  return [...versions.values()].flatMap((version): PlayedGame[] => {
    // Quem saiu da equipe, ou entrou por engano, pode ter ficado com uma linha velha: vale o último toque deste juiz
    const time = version.reduce((last, line) => line.time > last ? line.time : last, '');
    const current = version.filter(line => line.time === time && line.fields.resultado);
    if (current.length === 0) return [];
    const [{ number, judgeId, fields, id }] = current;
    const rival = fields.adversario?.value;
    const other = fields.equipe ? String(rival) : (rival && players.find(player => Number(player.number) === rival)?.id) || current.find(line => line.id !== id)?.id;
    return [{ number, judgeId, time, ids: [id, other ?? ''], isConfirmed: fields.conferida?.value === 1, ...readOutcome(rules, fields) }];
  });
}

/** Em cima, a que vale: a conferida e, entre iguais, a do toque mais novo */
export const byWeight = (a: PlayedGame, b: PlayedGame) => Number(b.isConfirmed) - Number(a.isConfirmed) || b.time.localeCompare(a.time);

/** "Ana L.", "Ana L. e Bia R." na dupla de raquete, ou o nome da equipe */
export const getShortName = ({ sport }: GameRules, { name, members }: Player) =>
  !members ? abbreviateName(name)
    : sport.family !== 'court' && [1, 2].includes(members.length) ? joinNames(members.map(member => abbreviateName(member.name))) : name;

/** O que muda na linha de uma pessoa: junte `modalityId`, `modelId` e `fields: []`, e vai para a fila */
export interface AthleteChanges {
  athleteId: string;
  teamId: number | null;
  changes: ScoreChanges;
}

export interface NoteContext {
  rules: GameRules;
  /** De todos os juízes, já com o que espera na fila deste aparelho */
  scores: Pick<Score, 'athleteId' | 'teamId' | 'judgeId' | 'values'>[];
  players: Player[];
  judgeId: string;
  /** A hora do aparelho, em ISO */
  now: string;
}

export interface GameNote {
  number: number;
  ids: [string, string];
  /** Nulo apaga o jogo */
  outcome: Outcome | null;
  isConfirmed: boolean;
}

const NOTHING = Object.fromEntries([...SETS, 'resultado', 'placar', 'penaltis', 'situacao', 'equipe', 'adversario'].map(key => [key, null]));

/** A linha que a pessoa já tem com este juiz manda na equipe: o banco não aceita uma segunda */
export const getRowTeam = ({ scores, judgeId }: Pick<NoteContext, 'scores' | 'judgeId'>, athleteId: string, player: Player | undefined) => {
  const row = scores.find(score => score.judgeId === judgeId && score.athleteId === athleteId);
  return row ? row.teamId : player?.members ? Number(player.id) : null;
};

/** O toque é sempre depois de tudo o que a tela mostrava deste jogo */
export const getNoteTime = ({ scores, now }: Pick<NoteContext, 'scores' | 'now'>, number: number) =>
  scores.reduce((time, { values }) => getTouchTime(readGameKeys(values).get(number)?.conferida?.text, time), now);

/**
 * O que gravar em cada pessoa dos dois lados, cada uma do lado dela. Lançar, corrigir, conferir e apagar são isto.
 * Quem este juiz tinha posto neste jogo e não está mais nele perde o jogo.
 */
export function toChanges(context: NoteContext, { number, ids, outcome, isConfirmed }: GameNote): AthleteChanges[] {
  const { rules, scores, players, judgeId } = context;
  const time = getNoteTime(context, number);
  const [first, second] = ids.map(id => players.find(player => player.id === id));
  const getSide = (own: Player | undefined, other: Player | undefined, otherId: string, view: Outcome) => !own ? [] : (own.members ?? [{ athleteId: own.id }]).map(({ athleteId }) => ({
    athleteId,
    teamId: getRowTeam(context, athleteId, own),
    changes: toGameKeys(number, {
      ...NOTHING,
      ...toFields(rules, view),
      equipe: own.members ? { value: Number(own.id), text: getShortName(rules, own) } : null,
      adversario: { value: Number(own.members ? otherId : other?.number) || 0, text: other ? getShortName(rules, other) : '' },
      conferida: toChecked(isConfirmed, time),
    }),
  }));
  const written = outcome ? [...getSide(first, second, ids[1], outcome), ...getSide(second, first, ids[0], flipOutcome(outcome))] : [];
  const erased = scores
    .filter(score => score.judgeId === judgeId && readGameKeys(score.values).get(number)?.resultado && !written.some(({ athleteId }) => athleteId === score.athleteId))
    .map(({ athleteId, teamId }) => ({ athleteId, teamId, changes: toGameKeys(number, { ...NOTHING, conferida: toChecked(false, time) }) }));
  return [...written, ...erased];
}
