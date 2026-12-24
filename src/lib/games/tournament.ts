import type { Score } from '../api/scores';
import { readGameKeys } from '../gameKeys';
import { getRunnerId, type HeatPlan } from '../heats';
import type { GameRules } from '../sports';
import { byWeight, flipOutcome, type PlayedGame } from './notes';
import { findGroup, FIRST_EXTRA, type Game, getGroupLetter, listGames, listPhases, parseSlot } from './plan';
import { rankGroup, type TableRow } from './table';
import { t } from '@/i18n/t';

/** Quem está de um lado do jogo */
export interface GameSide {
  /** O que está montado: pessoa, equipe ou vaga. `describeSlot` põe em palavras. */
  slot: string;
  /** Nulo enquanto a vaga não abre */
  id: string | null;
  /** Falta conferir o que abriu a vaga: ainda pode mudar */
  isProvisional?: boolean;
  /** Ninguém passou: quem está do outro lado segue direto, sem jogar */
  isEmpty?: boolean;
  /** Os jogos que faltam lançar para a vaga abrir */
  waitsFor?: number[];
  /** A conta não separou: a organização escolhe um destes, com `fillSlot` */
  tied?: string[];
}

export interface TournamentGame extends Game {
  /** A partir de 0. Menos 1 no mata-mata e no jogo que não estava marcado. */
  group: number;
  /** "Semifinal". Só no mata-mata. */
  phase?: string;
  sides: [GameSide, GameSide];
  /** O que vale, na ordem de `sides` */
  result?: PlayedGame;
  /** As versões de outros juízes que dizem outra coisa */
  conflicts: PlayedGame[];
  /** Quem tem o lugar e não jogou: uma correção mudou quem passou depois deste jogo. A organização decide se apaga e joga de novo. */
  bypassed: string[];
}

export interface Tournament {
  /** Os jogos montados, na ordem dos números */
  games: TournamentGame[];
  /** Os que não estavam marcados. Não contam no grupo. */
  extras: TournamentGame[];
  /** Uma tabela por grupo, na ordem das letras */
  tables: TableRow[][];
}

/** O lugar que o juiz deu a quem passou: o atleta pode não ler a nota dos outros, e só assim sabe onde joga */
export interface Seat {
  athleteId: string;
  /** Pessoa ou equipe */
  id: string;
  number: number;
  lane: number;
}

/** Só de quem ainda não jogou. Entre os juízes, vale o último toque: um deu o lugar, e outro pode ter tirado. */
export function readSeats(scores: Pick<Score, 'athleteId' | 'teamId' | 'values'>[]): Seat[] {
  const lines = scores.flatMap(score => [...readGameKeys(score.values)].map(([number, { lugar, resultado, equipe, conferida }]) => (
    { athleteId: score.athleteId, number, id: equipe ? String(equipe.value) : getRunnerId(score), lane: resultado ? undefined : lugar?.value, time: conferida?.text ?? '' }
  )));
  return lines.flatMap(({ time, lane, ...line }) =>
    lane && !lines.some(other => other.athleteId === line.athleteId && other.number === line.number && other.time > time) ? [{ ...line, lane }] : []);
}

/** A versão com os lados na ordem do jogo montado. Sem o adversário na nota, vale o do plano. */
function orient(game: PlayedGame, [first, second]: [string | null, string | null]): PlayedGame {
  const { ids: [own, other] } = game;
  const known: PlayedGame = { ...game, ids: [own, other || (own === first ? second : own === second ? first : null) || ''] };
  return own === second || known.ids[1] === first ? { ...flipOutcome(known), ids: [known.ids[1], own] } : known;
}

const getContent = ({ ids, winner, score, penalties, move, reason }: PlayedGame) => JSON.stringify([ids, winner, score, penalties, move, reason]);
const isDifferent = (a: PlayedGame, b: PlayedGame) => getContent(a) !== getContent(b) || (!!a.sets && !!b.sets && JSON.stringify(a.sets) !== JSON.stringify(b.sets));
/** Na mesma ordem do que vale: cada juiz pode ter lançado de um lado */
const listConflicts = (result: PlayedGame, others: PlayedGame[]) => others.map(other => orient(other, result.ids)).filter(other => isDifferent(other, result));

/** Quem o jogo manda para a vaga `V` ou `P` */
function getPasser({ number, result, sides }: TournamentGame, takesWinner: boolean): Omit<GameSide, 'slot'> {
  if (result && result.winner !== null) return { id: result.ids[takesWinner ? result.winner : 1 - result.winner], isProvisional: !result.isConfirmed };
  // Os dois perderam: a vaga seguinte também fica vazia
  if (result?.reason) return { id: null, isEmpty: true, isProvisional: !result.isConfirmed };
  const empty = result ? -1 : sides.findIndex(({ isEmpty }) => isEmpty);
  if (empty < 0) return { id: null, waitsFor: [number] };
  // Enquanto falta conferir quem não veio, passar direto também pode mudar
  return { ...(takesWinner ? sides[1 - empty] : { id: null, isEmpty: true }), isProvisional: sides.some(({ isProvisional }) => isProvisional) };
}

/** Fora do que foi montado: vale para quem jogou, mas não conta no grupo */
const toExtra = (number: number, ids: [string, string]): TournamentGame =>
  ({ number, court: 0, group: -1, slots: ids, sides: ids.map(id => ({ slot: id, id: id || null })) as [GameSide, GameSide], conflicts: [], bypassed: [] });

/**
 * O plano e os resultados juntos: quem está em cada jogo, com as vagas já abertas, o que vale, o que falta e a tabela.
 * A nota vence o plano: se jogaram outras equipes, valem as da nota. Sem plano, tudo é avulso.
 */
export function getTournament(rules: GameRules, plan: Pick<HeatPlan, 'places' | 'groups'> | null, played: PlayedGame[], seats: Seat[] = []): Tournament {
  const { places = [], groups = [] } = plan ?? {};
  const planned = listGames(places);
  const phases = plan ? listPhases(plan) : [];
  const listVersions = (number: number) => played.filter(game => game.number === number).sort(byWeight);
  const groupGames = groups.map((_, group) => planned.filter(({ slots }) => findGroup(groups, slots) === group));
  const groupResults = groupGames.map(games => games.flatMap(({ number, slots }) => listVersions(number).slice(0, 1).map(game => orient(game, slots))));
  const tables = groups.map((group, index) => rankGroup(rules, group, groupResults[index]));
  const slotsInUse = new Set(places.map(({ id }) => id));
  const knockoutIds = new Set(planned.filter(({ slots }) => findGroup(groups, slots) < 0).flatMap(({ slots }) => slots));

  const openGroupSlot = (group: number, position: number): Omit<GameSide, 'slot'> => {
    const waitsFor = groupGames[group].filter(({ number }) => listVersions(number).length === 0).map(({ number }) => number);
    if (waitsFor.length > 0) return { id: null, waitsFor };
    // Quem a organização escolheu no desempate já está no lugar da vaga: saem da conta ele e a vaga dele
    const rows = tables[group].filter(({ id, isOut }) => !isOut && !knockoutIds.has(id));
    const row = rows[[1, 2].filter(other => other < position && slotsInUse.has(`${getGroupLetter(group)}${other}`)).length];
    const isProvisional = groupResults[group].some(({ isConfirmed }) => !isConfirmed);
    if (!row) return { id: null, isEmpty: true, isProvisional };
    const tied = rows.filter(other => other.position === row.position).map(({ id }) => id);
    return tied.length > 1 ? { id: null, tied, isProvisional } : { id: row.id, isProvisional };
  };

  const games = new Map<number, TournamentGame>();
  const openSlot = (slot: string): GameSide => {
    const parsed = parseSlot(slot);
    if (!parsed) return { slot, id: slot };
    if (parsed.type === 'group') return { ...openGroupSlot(parsed.group, parsed.position), slot };
    const source = planned.find(({ number }) => number === parsed.number);
    return { ...(source ? getPasser(openGame(source), parsed.takesWinner) : { id: null, waitsFor: [parsed.number] }), slot };
  };
  const openGame = (game: Game): TournamentGame => {
    const { number, slots } = game;
    if (games.has(number)) return games.get(number)!;
    const opened = slots.map((slot, index): GameSide => {
      const side = openSlot(slot);
      // Só o lado: a mesa pode ter mudado depois
      const seat = side.id ? undefined : seats.find(other => other.number === number && (other.lane - 1) % 2 === index);
      return seat ? { slot, id: seat.id } : side;
    });
    const [result, ...others] = listVersions(number).map(version => orient(version, [opened[0].id, opened[1].id]));
    const full: TournamentGame = {
      ...game,
      group: findGroup(groups, slots),
      phase: phases.find(phase => phase.games.some(other => other.number === number))?.name,
      sides: (result ? result.ids.map((id, index) => ({ slot: slots[index], id: id || null })) : opened) as [GameSide, GameSide],
      result,
      conflicts: result ? listConflicts(result, others) : [],
      bypassed: result ? opened.flatMap(({ id }) => id && !result.ids.includes(id) ? [id] : []) : [],
    };
    games.set(number, full);
    return full;
  };
  planned.forEach(openGame);

  // Dois juízes sem internet podem criar o mesmo número para jogos diferentes
  const extras = new Map<string, PlayedGame[]>();
  played.filter(({ number }) => !games.has(number)).sort(byWeight).forEach(game => {
    const key = `${game.number}:${[...game.ids].sort()}`;
    extras.set(key, [...(extras.get(key) ?? []), game]);
  });
  return {
    games: planned.map(({ number }) => games.get(number)!),
    extras: [...extras.values()].map(([result, ...others]): TournamentGame => ({
      ...toExtra(result.number, result.ids), result, conflicts: listConflicts(result, others),
    })).sort((a, b) => a.number - b.number),
    tables,
  };
}

export const isPending = ({ result, sides }: TournamentGame) => !result && !sides.some(({ isEmpty }) => isEmpty);
export const isReady = (game: TournamentGame) => isPending(game) && game.sides.every(({ id }) => id);

/** O que falta a alguém, do menor número para o maior: o primeiro é o próximo jogo. Quem não vem mais perde todos por W.O. */
export function getPendingGames({ games }: Tournament, id: string) {
  const own = games.filter(game => isPending(game) && game.sides.some(side => side.id === id));
  // Só com as próprias notas, a pessoa não sabe que o adversário não vem: o lugar na fase seguinte diz que ela passou direto
  return own.filter(({ number }) => !own.some(({ sides }) => sides.some(side => side.id === id && side.slot === `V${number}`)));
}

/** O próximo da quadra: dos que já têm os dois lados, primeiro os de grupo. Se nenhum está pronto, o primeiro que espera. */
export function getNextOnCourt({ games }: Tournament, court: number): TournamentGame | undefined {
  const pending = games.filter(game => game.court === court && isPending(game));
  const ready = pending.filter(isReady);
  return ready.find(({ group }) => group >= 0) ?? ready[0] ?? pending[0];
}

/** O juiz tocou nos dois: o jogo que falta entre eles, o que já fizeram ou, se não estava marcado, um avulso novo */
export function getGameOf({ games, extras }: Tournament, ids: [string, string]): TournamentGame {
  const own = [...games, ...extras].filter(({ sides }) => ids.every(id => sides.some(side => side.id === id)));
  return own.find(isPending) ?? own.at(-1) ?? toExtra(Math.max(FIRST_EXTRA - 1, ...extras.map(({ number }) => number)) + 1, ids);
}

export interface Medal {
  position: 1 | 2 | 3;
  id: string;
  isProvisional: boolean;
}

/** Só para a organização: o atleta fica sabendo na premiação. Vazio enquanto não acaba. */
export function getPodium({ games, tables }: Tournament): Medal[] {
  const inPhase = (name: string) => games.filter(({ phase }) => phase === name);
  const toMedal = (position: Medal['position'], { id, isProvisional = false }: Omit<GameSide, 'slot'>): Medal[] => id ? [{ position, id, isProvisional }] : [];
  const [final] = inPhase(t('Final'));
  if (final) {
    const champion = getPasser(final, true);
    if (champion.waitsFor || champion.tied) return [];
    const thirds = inPhase(t('3º lugar'));
    return [
      ...toMedal(1, champion),
      ...toMedal(2, getPasser(final, false)),
      ...(thirds.length > 0 ? thirds.map(game => getPasser(game, true)) : inPhase(t('Semifinal')).map(game => getPasser(game, false))).flatMap(side => toMedal(3, side)),
    ];
  }
  if (tables.length !== 1 || games.length === 0 || games.some(isPending)) return [];
  const isProvisional = games.some(({ result }) => !result!.isConfirmed);
  return tables[0].filter(({ position, isOut }) => position <= 3 && !isOut).map(({ id, position }) => ({ id, position: position as Medal['position'], isProvisional }));
}
