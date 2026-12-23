import { describePoints } from '../boardGames';
import {
  flipOutcome, getPendingGames, getPodium, getTournament, isPending, listPhases, type PlayedGame, rankGroup, readGames, readSeats, type TournamentGame,
} from '../games';
import { readHeatPlan } from '../heats';
import { countNoun } from '../planText';
import { DISQUALIFIED, MISSED } from '../scoring';
import { type GameRules, readGameRules } from '../sports';
import { rankPlain } from './plain';
import { describeDoubt, type Findings, groupScores, placeBy, type Ranker, readNotes } from './ranker';

const THIRD = '3º lugar';
const GROUPS = 'Fase de grupos';
const GAMES = { one: 'jogo', many: 'jogos' };
const WINS = { one: 'vitória', many: 'vitórias' };

/** O placar do lado de uma pessoa ou equipe: "2 x 1", "1 x 1 (4 x 3)", "Ippon" */
function describeScore({ sport }: GameRules, game: PlayedGame, id: string): string {
  const { winner, score, penalties, move, reason } = game.ids[0] === id ? game : flipOutcome(game);
  if (reason === 'missed') return 'W.O.';
  // O sinal que ninguém vê, depois do traço, não deixa "Waza-ari" se partir em duas linhas
  if (sport.moves && move) return `${winner === 0 ? '' : 'Perdeu por '}${move.replace('-', '-\u2060')}`;
  return `${score.join(' x ')}${penalties ? ` (${penalties.join(' x ')})` : ''}`;
}

const isIn = ({ sides }: TournamentGame, id: string) => sides.some(side => side.id === id);
/** Enquanto ninguém conferiu nenhuma das versões, não dá para saber qual vale */
const isDoubtful = ({ result, conflicts }: TournamentGame) => conflicts.length > 0 && !result!.isConfirmed;

function describeGameDoubt(rules: GameRules, { number, result, conflicts }: TournamentGame, id: string): string {
  const scores = [...new Set([result!, ...conflicts].filter(({ ids }) => ids.includes(id)).map(game => describeScore(rules, game, id)))];
  return `${describeDoubt(scores.length > 1 ? scores : ['placares diferentes'])} no jogo ${number}`;
}

/** Mata-mata: o pódio e a fase em que cada um parou. Um grupo só: a tabela. */
export const rankGames: Ranker = input => {
  const { fields, entrants, scores } = input;
  const rules = readGameRules(fields);
  // Com quem saiu da modalidade: a nota dele diz contra quem foi o jogo dos outros
  const played = rules ? readGames(rules, scores, entrants) : [];
  if (!rules || played.length === 0) return rankPlain(input);

  const plan = readHeatPlan(fields);
  const tournament = getTournament(rules, plan, played, readSeats(scores));
  const { games, extras, tables } = tournament;
  const all = [...games, ...extras];
  const phases = plan ? listPhases(plan).map(({ name }) => name) : [];
  const listOwn = (id: string) => all.filter(game => game.result && isIn(game, id));
  const isChecked = (id: string) => listOwn(id).every(({ result }) => result!.isConfirmed);

  const own = groupScores(input);
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const left = entrants.map(({ id }) => id).filter(id => {
    const { situation, isConfirmed } = readNotes(own.get(id)!, () => false);
    const isOut = situation === DISQUALIFIED || (!!situation && listOwn(id).length === 0);
    if (isOut) findings.out.push({ id, text: situation, isConfirmed });
    return !isOut;
  });
  const settle = (id: string, onSettled: () => void) => {
    const doubt = all.find(game => isDoubtful(game) && isIn(game, id));
    if (doubt) findings.doubts.push({ id, text: describeGameDoubt(rules, doubt, id) });
    else onSettled();
  };

  const pending = games.filter(isPending).length;
  const unchecked = all.filter(({ result }) => result && !result.isConfirmed).length;
  const common = {
    progress: pending > 0 ? [`${pending === 1 ? 'Falta' : 'Faltam'} ${pending} de ${countNoun(games.length, GAMES)}`] : [],
    unconfirmed: unchecked > 0 ? countNoun(unchecked, GAMES) : undefined,
  };

  // Todos contra todos. Sem os jogos montados, vale o que já foi jogado.
  if (phases.length === 0 && tables.length <= 1) {
    const rows = tables[0] ?? rankGroup(rules, left, all.map(({ result }) => result!));
    const countOpen = (id: string) => getPendingGames(tournament, id).length;
    const isPlaying = ({ id, isOut }: typeof rows[number]) => left.includes(id) && listOwn(id).length > 0 && (!isOut || countOpen(id) > 0);
    const table = placeBy(rows.filter(isPlaying), (a, b) => a.position - b.position);
    const usesWins = !rules.sport.points[1] && !rules.sport.points[2];
    table.forEach(({ id, place, points, reason }) => settle(id, () => findings.ranked.push({
      id, place,
      result: usesWins ? countNoun(points, WINS) : describePoints(points),
      detail: reason && `Na frente ${reason}`,
      isConfirmed: isChecked(id),
      isOpen: countOpen(id) > 0,
    })));
    left.filter(id => !table.some(row => row.id === id)).forEach(id => {
      const open = countOpen(id);
      if (listOwn(id).length > 0) findings.out.push({ id, text: MISSED, isConfirmed: isChecked(id) });
      else findings.missing.push({ id, ...(open > 0 && { text: `${open === 1 ? 'Falta' : 'Faltam'} ${countNoun(open, GAMES)}` }) });
    });
    return { ...findings, ...common, progress: tables.length > 0 ? common.progress : ['Os jogos não foram montados: confira se todos já jogaram'] };
  }

  const podium = getPodium(tournament).filter(({ id }) => left.includes(id));
  const describePhase = (name: string) => name === THIRD ? 'Disputa de 3º lugar' : name;
  const getLastPhase = (id: string) => phases.filter(name => games.some(game => game.phase === name && game.result && isIn(game, id))).at(-1);
  placeBy(podium, (a, b) => a.position - b.position).forEach(({ id, place, isProvisional }) => settle(id, () => {
    const phase = getLastPhase(id)!;
    const { result } = games.find(game => game.phase === phase && isIn(game, id))!;
    findings.ranked.push({ id, place, result: describeScore(rules, result!, id), detail: describePhase(phase), isConfirmed: !isProvisional });
  }));

  const stopped = new Map<string, string[]>();
  left.filter(id => !podium.some(medal => medal.id === id)).forEach(id => settle(id, () => {
    const [next] = getPendingGames(tournament, id);
    const group = plan?.groups?.findIndex(ids => ids.includes(id)) ?? -1;
    const isWaiting = group >= 0 && !getLastPhase(id) && games.some(game => game.group === group && isPending(game));
    const isTied = games.some(({ sides }) => sides.some(({ tied }) => tied?.includes(id)));
    if (next) findings.missing.push({ id, text: next.phase ? `Falta jogar: ${describePhase(next.phase).toLowerCase()}` : 'Ainda joga no grupo' });
    else if (isWaiting) findings.missing.push({ id, text: 'Espera os outros jogos do grupo' });
    else if (isTied) findings.missing.push({ id, text: 'Empate no grupo: a organização escolhe quem passa' });
    else if (listOwn(id).length === 0) findings.missing.push({ id });
    else {
      const title = describePhase(getLastPhase(id) ?? (group >= 0 ? GROUPS : 'Jogo avulso'));
      stopped.set(title, [...(stopped.get(title) ?? []), id]);
    }
  }));
  const titles = [...[...phases].reverse().map(describePhase), GROUPS, 'Jogo avulso'];
  return {
    ...findings, ...common,
    hasNoTies: true,
    groups: titles.flatMap(title => stopped.has(title) ? [{ title, people: stopped.get(title)!.map(id => ({ id, isConfirmed: isChecked(id) })) }] : []),
    progress: phases.length > 0 ? common.progress : [...common.progress, 'Falta montar as finais'],
  };
};
