import { getTournamentFormat, isClosed, isRoundConfirmed, isRoundDone, rankPlayers, readTournament } from '../boardGames';
import { CRITERION_TEXT } from '../chessText';
import { getChessSettings } from '../chessTables';
import { readGameKeys } from '../gameKeys';
import { countNoun } from '../planText';
import { DISQUALIFIED, getPlacementRule } from '../scoring';
import { rankPlain } from './plain';
import { describeDoubt, type Findings, formatPoints, groupScores, placeBy, type Ranker, readNotes } from './ranker';
import { t, tAs } from '@/i18n/t';

const describeResult = (points: number) => points === 1 ? t('vitória') : points > 0 ? tAs('xadrez')`empate` : t('derrota');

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
  // Mostrar a rodada 1 já grava as mesas, e o ponto de quem folga: ainda não é resultado
  const hasStarted = rounds.some(({ games }) => games.some(({ outcome, hasConflict }) => outcome || hasConflict));
  const own = groupScores(input);
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const left = entrants.map(({ id }) => id).filter(id => {
    const hasPlayed = players.some(player => player.id === id);
    const { situation, isConfirmed } = readNotes(own.get(id)!, () => false);
    if (situation === DISQUALIFIED || (situation && !hasPlayed)) findings.out.push({ id, text: situation, isConfirmed });
    else if (hasPlayed && hasStarted) return true;
    else if (hasClosed) findings.out.push({ id, text: t('Não jogou'), isConfirmed: true });
    else findings.missing.push({ id });
    return false;
  });

  const everyone = rankPlayers(tournament, format.isRoundRobin);
  const ranked = everyone.filter(({ id }) => left.includes(id));
  placeBy(ranked.map(({ place: position, ...player }) => ({ ...player, position })), (a, b) => a.position - b.position).forEach(({ id, place, position, points, decidedBy }) => {
    const games = rounds.flatMap((round, index) => round.games.filter(({ white, black }) => [white, black].includes(id)).map(game => ({ ...game, number: index + 1 })));
    const doubt = games.find(({ hasConflict }) => hasConflict);
    if (doubt) {
      const results = own.get(id)!.flatMap(({ values }) => readGameKeys(values).get(doubt.number)?.resultado ?? []);
      return findings.doubts.push({ id, text: describeDoubt([...new Set(results.map(({ value }) => describeResult(value)))], t`Rodada ${doubt.number}`) });
    }
    // O critério compara com quem ficou logo acima: se essa pessoa saiu, ele não explica mais nada
    const above = everyone.filter(other => other.place < position).at(-1);
    findings.ranked.push({
      id, place,
      result: formatPoints(points),
      detail: decidedBy && left.includes(above!.id) ? CRITERION_TEXT[decidedBy] : undefined,
      isConfirmed: games.every(({ isConfirmed }) => isConfirmed),
      isOpen: !hasClosed,
    });
  });

  const unchecked = rounds.filter(round => isRoundDone(round) && !isRoundConfirmed(round)).length;
  const total = Math.max(format.rounds, rounds.length);
  return {
    ...findings,
    progress: hasClosed ? []
      : !isRoundDone(rounds.at(-1)!) ? [t`A rodada ${rounds.length} de ${total} ainda não acabou`]
      : rounds.length < total ? [t`Falta a rodada ${rounds.length + 1} de ${total}`] : [t('Falta o juiz encerrar')],
    unconfirmed: unchecked > 0 ? countNoun(unchecked, { one: t('rodada'), many: t('rodadas') }) : undefined,
  };
};
