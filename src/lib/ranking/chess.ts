import { describePoints, getTournamentFormat, isClosed, isRoundConfirmed, isRoundDone, rankPlayers, readTournament } from '../boardGames';
import { CRITERION_TEXT } from '../chessText';
import { getChessSettings } from '../chessTables';
import { readGameKeys } from '../gameKeys';
import { countNoun } from '../planText';
import { DISQUALIFIED, getPlacementRule } from '../scoring';
import { rankPlain } from './plain';
import { describeDoubt, type Findings, groupScores, placeBy, type Ranker, readNotes } from './ranker';

/** Xadrez e dama: os pontos e, no empate, os critérios que o árbitro vê ao encerrar */
export const rankChess: Ranker = input => {
  const { fields, entrants, scores } = input;
  // Com quem saiu da modalidade: os pontos de quem jogou contra ele continuam valendo
  const tournament = readTournament(scores);
  // O juiz lançou só o total de cada um
  if (tournament.rounds.length === 0) return rankPlain(input);

  const { rounds, players } = tournament;
  const format = getTournamentFormat(tournament, getChessSettings(fields));
  const hasClosed = isClosed(scores, tournament, getPlacementRule(fields)!.key);
  const own = groupScores(input);
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const left = entrants.map(({ id }) => id).filter(id => {
    const hasPlayed = players.some(player => player.id === id);
    const { situation, isConfirmed } = readNotes(own.get(id)!, () => false);
    if (situation === DISQUALIFIED || (situation && !hasPlayed)) findings.out.push({ id, text: situation, isConfirmed });
    else if (hasPlayed) return true;
    else if (hasClosed) findings.out.push({ id, text: 'Não jogou', isConfirmed: true });
    else findings.missing.push({ id });
    return false;
  });

  const ranked = rankPlayers(tournament, format.isRoundRobin).filter(({ id }) => left.includes(id));
  placeBy(ranked.map(({ place: position, ...player }) => ({ ...player, position })), (a, b) => a.position - b.position).forEach(({ id, place, points, decidedBy }) => {
    const games = rounds.flatMap((round, index) => round.games.filter(({ white, black }) => [white, black].includes(id)).map(game => ({ ...game, number: index + 1 })));
    const doubt = games.find(({ hasConflict }) => hasConflict);
    if (doubt) {
      const results = own.get(id)!.flatMap(({ values }) => readGameKeys(values).get(doubt.number)?.resultado ?? []);
      findings.doubts.push({ id, text: `${describeDoubt([...new Set(results.map(({ value }) => describePoints(value)))])} na rodada ${doubt.number}` });
    } else findings.ranked.push({
      id, place,
      result: describePoints(points),
      detail: decidedBy ? CRITERION_TEXT[decidedBy] : undefined,
      isConfirmed: games.every(({ isConfirmed }) => isConfirmed),
      isOpen: !hasClosed,
    });
  });

  const unchecked = rounds.filter(round => !isRoundConfirmed(round)).length;
  const total = Math.max(format.rounds, rounds.length);
  return {
    ...findings,
    progress: hasClosed ? []
      : !isRoundDone(rounds.at(-1)!) ? [`A rodada ${rounds.length} de ${total} ainda não acabou`]
      : rounds.length < total ? [`Falta a rodada ${rounds.length + 1} de ${total}`] : ['Falta o juiz encerrar'],
    unconfirmed: unchecked > 0 ? countNoun(unchecked, { one: 'rodada', many: 'rodadas' }) : undefined,
  };
};
