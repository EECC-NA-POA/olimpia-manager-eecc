import type { Score, ScoreChanges } from '../api/scores';
import { type GameField, getTouchTime, readGameKeys, toChecked, toGameKeys } from '../gameKeys';
import type { HeatPlan } from '../heats';
import type { FieldValue } from '../scoring';
import type { GameRules } from '../sports';
import { flipOutcome, getPlayerName, type Outcome, type Player, readGames, toFields } from './notes';
import { getTournament, readSeats } from './tournament';

export interface NoteContext {
  rules: GameRules;
  /** Nulo quando ninguém montou: tudo é avulso */
  plan: Pick<HeatPlan, 'places' | 'groups'> | null;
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

/** O que muda na linha de uma pessoa: junte `modalityId`, `modelId` e `fields: []`, e vai para a fila */
export interface AthleteChanges {
  athleteId: string;
  teamId: number | null;
  changes: ScoreChanges;
}

const FIELDS: GameField[] = ['resultado', 'placar', 'set1', 'set2', 'set3', 'set4', 'set5', 'penaltis', 'situacao', 'equipe', 'adversario', 'lugar'];
const NOTHING = Object.fromEntries(FIELDS.map(field => [field, null]));

/**
 * Tudo o que sobe com um toque do juiz, um pedido por pessoa. Lançar, corrigir, conferir e apagar são isto.
 * Vai a nota dos dois lados, cada um do lado dele, e o lugar no mata-mata de quem ganhou ou perdeu a vaga.
 */
export function toChanges({ rules, plan, scores, players, judgeId, now }: NoteContext, { number, ids, outcome, isConfirmed }: GameNote): AthleteChanges[] {
  const notes = scores.map(({ values }) => readGameKeys(values));
  /** O toque é sempre depois de tudo o que a tela mostrava deste jogo */
  const getTime = (game: number) => notes.reduce((time, games) => getTouchTime(games.get(game)?.conferida?.text, time), now);
  const findPlayer = (id: string) => players.find(player => player.id === id);
  const listAthletes = (player: Player | undefined) => !player ? [] : player.members?.map(({ athleteId }) => athleteId) ?? [player.id];
  const toTeam = (player: Player): FieldValue | null => player.members ? { value: Number(player.id), text: getPlayerName(rules, player) } : null;
  const write = (athleteId: string, player: Player, game: number, fields: Parameters<typeof toGameKeys>[1]): AthleteChanges => {
    // A linha que a pessoa já tem com este juiz manda na equipe: o banco não aceita uma segunda
    const row = scores.find(score => score.judgeId === judgeId && score.athleteId === athleteId);
    return { athleteId, teamId: row ? row.teamId : player.members ? Number(player.id) : null, changes: toGameKeys(game, fields) };
  };

  const time = getTime(number);
  const writeSide = (own: Player | undefined, otherId: string, view: Outcome) => listAthletes(own).map(athleteId => {
    const other = findPlayer(otherId);
    return write(athleteId, own!, number, {
      ...toFields(rules, view),
      equipe: toTeam(own!),
      adversario: { value: Number(own!.members ? otherId : other?.number) || 0, text: other ? getPlayerName(rules, other) : '' },
      conferida: toChecked(isConfirmed, time),
    });
  });
  const written = outcome ? [...writeSide(findPlayer(ids[0]), ids[1], outcome), ...writeSide(findPlayer(ids[1]), ids[0], flipOutcome(outcome))] : [];
  // Quem este juiz tinha posto neste jogo e não está mais nele
  const erased = scores
    .filter((score, index) => score.judgeId === judgeId && notes[index].get(number)?.resultado && !written.some(({ athleteId }) => athleteId === score.athleteId))
    .map(({ athleteId, teamId }): AthleteChanges => ({ athleteId, teamId, changes: toGameKeys(number, { ...NOTHING, conferida: toChecked(false, time) }) }));

  // Quem passou só ganha o lugar depois de conferido. Uma correção tira de um e dá ao outro.
  const played = readGames(rules, scores, players).filter(game => game.number !== number || game.judgeId !== judgeId);
  const { games } = getTournament(rules, plan, outcome ? [...played, { ...outcome, number, ids, judgeId, isConfirmed, time }] : played);
  const seats = readSeats(scores).filter(seat => seat.number !== number || !erased.some(({ athleteId }) => athleteId === seat.athleteId));
  const moved = games.filter(({ phase, result }) => phase && !result).flatMap(({ number: next, court, sides }) => {
    const held = seats.filter(seat => seat.number === next);
    const conferida = toChecked(false, getTime(next));
    const { one } = rules.sport.place;
    const left = held.filter(({ id }) => findPlayer(id) && !sides.some(side => side.id === id))
      .map(({ athleteId, id }) => write(athleteId, findPlayer(id)!, next, { lugar: null, equipe: null, conferida }));
    const arrived = sides.flatMap(({ id, slot, isProvisional }, index) => {
      const player = id && id !== slot && !isProvisional ? findPlayer(id) : undefined;
      const lane = court * 2 - 1 + index;
      const lugar = { value: lane, text: `${one.charAt(0).toUpperCase()}${one.slice(1)} ${court}` };
      return listAthletes(player).filter(athleteId => !held.some(seat => seat.athleteId === athleteId && seat.lane === lane))
        .map(athleteId => write(athleteId, player!, next, { lugar, equipe: toTeam(player!), conferida }));
    });
    return [...left, ...arrived];
  });

  const changes = new Map<string, AthleteChanges>();
  [...written, ...erased, ...moved].forEach(change => changes.set(change.athleteId, { ...change, changes: { ...changes.get(change.athleteId)?.changes, ...change.changes } }));
  return [...changes.values()];
}
