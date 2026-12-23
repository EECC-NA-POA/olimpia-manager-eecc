import {
  flipOutcome, getPendingGames, getPodium, getTournament, isPending, listPhases, type PlayedGame, rankGroup, readGames, readSeats, type Reason, type TournamentGame,
} from '../games';
import { getGameLabel, getGameVerb, toFinalScore } from '../gameText';
import { readHeatPlan } from '../heats';
import { joinNames } from '../text';
import { countEntrants, countNoun, getGameNoun } from '../planText';
import { DISQUALIFIED, MISSED } from '../scoring';
import { type GameRules, readGameRules } from '../sports';
import { rankPlain } from './plain';
import { describeDoubt, findNext, type Findings, formatPoints, groupScores, placeBy, type Ranker, readNotes, type Unranked } from './ranker';

const THIRD = '3º lugar';
const GROUPS = 'Fase de grupos';
const WINS = { one: 'vitória', many: 'vitórias' };

/** O jogo que não foi até o fim guarda um placar que nunca aconteceu: vale o motivo, para quem ganhou e para quem perdeu */
const ENDINGS: Record<Reason, [string, string]> = {
  missed: ['Ganhou por W.O.', MISSED],
  gaveUp: ['Ganhou por desistência', 'Desistiu'],
  disqualified: ['Ganhou por desclassificação', DISQUALIFIED],
};

/** Como o jogo acabou para uma pessoa ou equipe: "2 x 1", "Ganhou por ippon", "Desistiu" */
function describeGame(rules: GameRules, game: PlayedGame, id: string) {
  const { sport } = rules;
  const { winner, score, penalties, move, reason } = toFinalScore(rules, game.ids[0] === id ? game : flipOutcome(game));
  const hasWon = winner === 0;
  return {
    result: reason ? ENDINGS[reason][hasWon ? 0 : 1]
      // O sinal que ninguém vê, depois do traço, não deixa "waza-ari" se partir em duas linhas
      : sport.moves && move ? `${hasWon ? 'Ganhou' : 'Perdeu'} por ${move.toLowerCase().replace(/^por /, '').replace('-', '-\u2060')}`
      : score.join(' x '),
    penalties: penalties && `${penalties.join(' x ')} nos ${sport.tieLabel!.toLowerCase()}`,
  };
}

const isIn = ({ sides }: TournamentGame, id: string) => sides.some(side => side.id === id);
/** Enquanto ninguém conferiu nenhuma das versões, não dá para saber qual vale */
const isDoubtful = ({ result, conflicts }: TournamentGame) => conflicts.length > 0 && !result!.isConfirmed;

function describeGameDoubt(rules: GameRules, { number, result, conflicts }: TournamentGame, id: string): string {
  const own = [result!, ...conflicts].filter(({ ids }) => ids.includes(id)).map(game => describeGame(rules, game, id));
  const scores = [...new Set(own.map(({ result: score, penalties }) => penalties ? `${score} (${penalties})` : score))];
  return describeDoubt(scores.length > 1 ? scores : ['placares diferentes'], getGameLabel(rules, number));
}

const describePhase = (name: string) => name === THIRD ? 'Disputa de 3º lugar' : name;
/** "Pararam nas quartas de final" */
const describeStop = (name: string, count: number) =>
  `${count === 1 ? 'Parou' : 'Pararam'} ${/^(Quartas|Oitavas)/.test(name) ? 'nas' : 'na'} ${describePhase(name).toLowerCase()}`;

/** Mata-mata: o pódio e a fase em que cada um parou. Um grupo só: a tabela. */
export const rankGames: Ranker = input => {
  const { fields, entrants, scores } = input;
  const rules = readGameRules(fields);
  // Com quem saiu da modalidade: a nota dele diz contra quem foi o jogo dos outros
  const played = rules ? readGames(rules, scores, entrants) : [];
  if (!rules || played.length === 0) return rankPlain(input);

  // Jogo, luta ou disputa
  const noun = getGameNoun(rules);
  const verb = getGameVerb(rules);
  const none = `${noun.isMasculine ? 'nenhum' : 'nenhuma'} ${noun.one}`;
  const playing = `Ainda ${verb}ndo`;
  const onlyExtra = `Só em ${noun.one} extra`;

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

  const finish = (progress: string[], rest?: Partial<Findings>): Findings => {
    const pending = games.filter(isPending).length;
    const unchecked = all.filter(({ result }) => result && !result.isConfirmed).length;
    // Quem foi confirmado depois do sorteio não está em jogo nenhum
    const unplanned = plan ? findings.missing.filter(({ id }) => !games.some(game => isIn(game, id))).length : 0;
    return {
      ...findings, ...rest,
      progress: [
        ...(pending > 0 ? [`${pending === 1 ? 'Falta' : 'Faltam'} ${pending} de ${countNoun(games.length, noun)}`] : []),
        ...(unplanned > 0 ? [`${countEntrants(unplanned, entrants.some(({ members }) => members))} sem ${none}`] : []),
        ...progress,
      ],
      unconfirmed: unchecked > 0 ? countNoun(unchecked, noun) : undefined,
    };
  };

  // Todos contra todos. Sem os jogos montados, vale o que já foi jogado.
  if (phases.length === 0 && tables.length <= 1) {
    // Com quem saiu: quem ganhou dele continua com os pontos
    const everyone = [...new Set([...left, ...all.flatMap(({ sides }) => sides.flatMap(({ id }) => id ?? []))])];
    const rows = tables[0] ?? rankGroup(rules, everyone, all.map(({ result }) => result!));
    const countOpen = (id: string) => getPendingGames(tournament, id).length;
    const isPlaying = ({ id, isOut }: typeof rows[number]) => left.includes(id) && listOwn(id).length > 0 && (!isOut || countOpen(id) > 0);
    const table = placeBy(rows.filter(isPlaying), (a, b) => a.position - b.position);
    const usesWins = !rules.sport.points[1] && !rules.sport.points[2];
    table.forEach(({ id, place, points, reason }) => settle(id, () => findings.ranked.push({
      id, place,
      result: usesWins ? countNoun(points, WINS) : formatPoints(points),
      detail: reason && findNext(table, place)?.points === points ? `Na frente ${reason}` : undefined,
      isConfirmed: isChecked(id),
      isOpen: countOpen(id) > 0,
    })));
    left.filter(id => !table.some(row => row.id === id)).forEach(id => {
      const open = countOpen(id);
      if (listOwn(id).length > 0) findings.out.push({ id, text: MISSED, isConfirmed: isChecked(id) });
      else findings.missing.push({ id, text: open > 0 ? `${open === 1 ? 'Falta' : 'Faltam'} ${countNoun(open, noun)}` : `Sem ${none}` });
    });
    return finish(plan ? [] : [`${noun.isMasculine ? 'Os' : 'As'} ${noun.many} não foram ${noun.isMasculine ? 'montados' : 'montadas'}: confira se todos já ${verb}ram`]);
  }

  // Quem saiu depois da final deixa o lugar vago: quem sobe é a organização que diz
  const podium = getPodium(tournament).filter(({ id }) => left.includes(id));
  podium.forEach(({ id, position, isProvisional }) => settle(id, () => {
    const phase = position < 3 ? 'Final' : phases.includes(THIRD) ? THIRD : 'Semifinal';
    const result = games.find(game => game.phase === phase && isIn(game, id))?.result;
    const { result: text, penalties } = result ? describeGame(rules, result, id) : { result: 'Sem adversário', penalties: undefined };
    findings.ranked.push({ id, place: position, result: text, detail: [describePhase(phase), penalties].filter(Boolean).join(', '), isConfirmed: !isProvisional });
  }));
  const vacant = [1, 2].filter(place => podium.some(({ position }) => position > place) && !podium.some(({ position }) => position === place));

  const stages = new Map([playing, ...[...phases].reverse(), GROUPS, onlyExtra].map((name): [string, Unranked[]] => [name, []]));
  left.filter(id => !podium.some(medal => medal.id === id)).forEach(id => settle(id, () => {
    const [next] = getPendingGames(tournament, id);
    const last = listOwn(id).filter(({ phase }) => phase).sort((a, b) => phases.indexOf(a.phase!) - phases.indexOf(b.phase!)).at(-1);
    const group = plan?.groups?.findIndex(ids => ids.includes(id)) ?? -1;
    const isWaiting = group >= 0 && !last && games.some(game => game.group === group && isPending(game));
    const isTied = games.some(({ sides }) => sides.some(({ tied }) => tied?.includes(id)));
    const open = next ? (next.phase ? `Falta ${verb}r: ${describePhase(next.phase).toLowerCase()}` : `Ainda ${verb} no grupo`)
      : isWaiting ? `Espera ${noun.isMasculine ? 'os outros' : 'as outras'} ${noun.many} do grupo`
      : isTied ? 'Empate no grupo: a organização escolhe quem passa'
      : group >= 0 && phases.length === 0 ? 'Espera as finais' : undefined;
    if (open) stages.get(playing)!.push({ id, text: open });
    else if (listOwn(id).length === 0) findings.missing.push({ id, text: `Sem ${none}` });
    else stages.get(last?.phase ?? (group >= 0 ? GROUPS : onlyExtra))!.push({
      id, isConfirmed: isChecked(id), ...(last?.result?.reason && { text: describeGame(rules, last.result, id).result }),
    });
  }));
  // Corrigiram quem passou depois de o jogo seguinte já ter resultado
  const changed = games.filter(({ bypassed }) => bypassed.length > 0).map(({ number }) => String(number));
  const label = changed.length === 1 ? `${noun.isMasculine ? 'o' : 'a'} ${noun.one}` : `${noun.isMasculine ? 'os' : 'as'} ${noun.many}`;
  return finish(phases.length > 0 ? [] : ['Falta montar as finais'], {
    hasNoTies: true,
    groups: [...stages].flatMap(([name, people]) => people.length === 0 ? [] : [{ title: name === playing || name === onlyExtra ? name : describeStop(name, people.length), people }]),
    ...(vacant.length > 0 && { notice: { title: `Sem ${joinNames(vacant.map(place => `${place}º`))} lugar`, text: 'A organização decide quem sobe.' } }),
    ...(changed.length > 0 && { notice: { title: `Conferir ${label} ${joinNames(changed)}`, text: `Uma correção mudou quem passou, e quem tem o lugar agora não ${verb.slice(0, -1)}ou. A organização decide.` } }),
  });
};
