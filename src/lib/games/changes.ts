import { applyQueued, type Score, type ScoreChanges } from '../api/scores';
import { type GameField, getTouchTime, readGameKeys, toChecked, toGameKeys } from '../gameKeys';
import type { HeatPlan } from '../heats';
import type { FieldValue } from '../scoring';
import type { GameRules } from '../sports';
import { flipOutcome, getLineId, getPlayerName, type Outcome, type Player, readGames, toFields } from './notes';
import { FIRST_EXTRA } from './plan';
import { getTournament, readSeats } from './tournament';

export interface NoteContext {
  rules: GameRules;
  /** Nulo quando ninguém montou: tudo é avulso */
  plan: Pick<HeatPlan, 'places' | 'groups'> | null;
  /** De todos os juízes, já com o que espera na fila deste aparelho */
  scores: Score[];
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
const MAX_NAME = 50;
/** O nome vai na nota só para o atleta ler: quem compete é o número. Comprido demais, o banco pode recusar o jogo inteiro. */
const cutName = (name: string) => name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1).trimEnd()}…` : name;

/**
 * Tudo o que sobe com um toque do juiz, um pedido por pessoa. Lançar, corrigir, conferir e apagar são isto.
 * Vai a nota dos dois lados, cada um do lado dele, e o lugar no mata-mata de quem ganhou ou perdeu a vaga.
 * Quem não vem mais perde todos os jogos que faltam em uma chamada só: um por vez, o grupo nunca pareceria completo.
 */
export function toChanges({ rules, plan, scores, players, judgeId, now }: NoteContext, ...notes: GameNote[]): AthleteChanges[] {
  const saved = scores.map(({ values }) => readGameKeys(values));
  /** O toque é sempre depois de tudo o que a tela mostrava deste jogo */
  const getTime = (game: number) => saved.reduce((time, games) => getTouchTime(games.get(game)?.conferida?.text, time), now);
  const findPlayer = (id: string) => players.find(player => player.id === id);
  const toTeam = (player: Player): FieldValue | null => player.members ? { value: Number(player.id), text: cutName(getPlayerName(rules, player)) } : null;
  const listAthletes = (player: Player | undefined) => !player ? [] : player.members?.map(({ athleteId }) => athleteId) ?? [player.id];
  const write = (athleteId: string, player: Player, game: number, fields: Parameters<typeof toGameKeys>[1]): AthleteChanges => {
    // A linha que a pessoa já tem com este juiz manda na equipe: o banco não aceita uma segunda
    const row = scores.find(score => score.judgeId === judgeId && score.athleteId === athleteId);
    return { athleteId, teamId: row ? row.teamId : player.members ? Number(player.id) : null, changes: toGameKeys(game, fields) };
  };

  const writeGame = (number: number, ids: [string, string], outcome: Outcome, conferida: FieldValue) => {
    const writeSide = (id: string, otherId: string, view: Outcome) => {
      const [own, other] = [findPlayer(id), findPlayer(otherId)];
      return listAthletes(own).map(athleteId => write(athleteId, own!, number, {
        ...toFields(rules, view),
        equipe: toTeam(own!),
        adversario: { value: Number(own!.members ? otherId : other?.number) || 0, text: other ? cutName(getPlayerName(rules, other)) : '' },
        conferida,
      }));
    };
    return [...writeSide(ids[0], ids[1], outcome), ...writeSide(ids[1], ids[0], flipOutcome(outcome))];
  };

  const mine = readGames(rules, scores.filter(score => score.judgeId === judgeId), players);
  let last = Math.max(...saved.flatMap(games => [...games.keys()]));
  const results = notes.flatMap(({ number, ids, outcome, isConfirmed }) => {
    const time = getTime(number);
    // Sem ver um ao outro, dois juízes criam avulsos com o mesmo número. Quem está nos dois só guarda um: o que este juiz já tinha vai para um número novo.
    // Adversário que saiu da lista volta vazio: continua sendo o mesmo jogo
    const others = number < FIRST_EXTRA ? [] : mine.filter(game => game.number === number && !game.ids.every(id => !id || ids.includes(id)));
    const moved = outcome ? others.filter(game => game.ids.some(id => ids.includes(id))) : [];
    const staying = others.filter(game => !moved.includes(game));
    const written = outcome ? writeGame(number, ids, outcome, toChecked(isConfirmed, time)) : [];
    // Quem este juiz tinha posto neste jogo e não está mais nele
    const erased = scores.flatMap((score, index): AthleteChanges[] => {
      const fields = saved[index].get(number);
      if (score.judgeId !== judgeId || !fields?.resultado || written.some(({ athleteId }) => athleteId === score.athleteId)) return [];
      if (staying.some(game => game.time === fields.conferida?.text && game.ids.includes(getLineId(score.athleteId, fields)))) return [];
      return [{ athleteId: score.athleteId, teamId: score.teamId, changes: toGameKeys(number, { ...NOTHING, conferida: toChecked(false, time) }) }];
    });
    return [...written, ...erased, ...moved.flatMap(game => writeGame(last += 1, game.ids, game, toChecked(game.isConfirmed, game.time)))];
  });

  // Quem passou só ganha o lugar depois de conferido. Uma correção tira de um e dá ao outro.
  const after = applyQueued(scores, judgeId, results.map(change => ({ ...change, fields: [] })));
  const seats = readSeats(after);
  const { games } = getTournament(rules, plan, readGames(rules, after, players));
  const seated = games.filter(({ phase }) => phase).flatMap(({ number, court, result, sides: all }) => {
    // Contra ninguém não há jogo: quem está do outro lado passa direto
    const sides = all.some(({ isEmpty }) => isEmpty) ? [] : all;
    const held = seats.filter(seat => seat.number === number);
    const conferida = toChecked(false, getTime(number));
    const { one } = rules.sport.place;
    const left = held.filter(({ id }) => findPlayer(id) && !sides.some(side => side.id === id))
      .map(({ athleteId, id }) => write(athleteId, findPlayer(id)!, number, { lugar: null, equipe: null, conferida }));
    const arrived = result ? [] : sides.flatMap(({ id, slot, isProvisional }, index) => {
      const player = id && id !== slot && !isProvisional ? findPlayer(id) : undefined;
      const lane = court * 2 - 1 + index;
      const lugar = { value: lane, text: `${one.charAt(0).toUpperCase()}${one.slice(1)} ${court}` };
      return listAthletes(player).filter(athleteId => !held.some(seat => seat.athleteId === athleteId && seat.lane === lane))
        .map(athleteId => write(athleteId, player!, number, { lugar, equipe: toTeam(player!), conferida }));
    });
    return [...left, ...arrived];
  });

  const changes = new Map<string, AthleteChanges>();
  [...results, ...seated].forEach(change => changes.set(change.athleteId, { ...change, changes: { ...changes.get(change.athleteId)?.changes, ...change.changes } }));
  return [...changes.values()];
}
