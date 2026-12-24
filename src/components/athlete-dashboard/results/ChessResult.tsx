import { ChessPiece } from '@/components/venue/ChessPiece';
import { COLOR_NAMES, describePoints, isFinished as isTournamentOver, readOwnRounds } from '@/lib/boardGames';
import { describeOwnResult, getOwnPoints } from '@/lib/chessText';
import { toSentence } from '@/lib/planText';
import { getPlacementRule, isConfirmed, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { cn } from '@/lib/utils';
import type { ChessVenue } from '@/lib/venues';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';
import { bit, t } from '@/i18n/t';

/** Uma placa por rodada, com a peça da cor em que a pessoa jogou. Nunca colocação, desempate ou pontos dos outros. */
export function ChessResult({ modality, fields, scores, isFinished }: ResultArtProps) {
  const venue: ChessVenue = getModalityVenue(modality, fields) === 'checkers' ? 'checkers' : 'chess';
  const resultKey = getPlacementRule(fields)?.key ?? 'resultado';
  const rounds = readOwnRounds(scores);
  const played = rounds.filter(({ points }) => points !== null);

  if (rounds.length === 0) {
    // Só o total, lançado sem as rodadas, ou quem não veio
    const [score] = scores.filter(({ values }) => values[resultKey] ?? values[SITUATION_KEY]);
    return score && (
      <div className="space-y-2">
        <p className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">
          {score.values[resultKey] ? describePoints(score.values[resultKey].value) : score.values[SITUATION_KEY].text}
        </p>
        <ResultStatus isConfirmed={isConfirmed(score.values)} isFinished={isFinished} />
      </div>
    );
  }

  const isOver = isTournamentOver(scores, resultKey);
  return (
    <div className="space-y-3">
      {played.length > 0 && (
        <p>
          <strong className="block font-display text-[32px] leading-9 text-olimpics-green-deep">{describePoints(getOwnPoints(rounds))}</strong>
          {t`${isOver ? bit`Acabou, depois de` : bit`em`} ${played.length === 1 ? bit`1 rodada` : bit`${played.length} rodadas`}`}
        </p>
      )}
      <ol className="board board-chess chess-own">
        {rounds.map(round => (
          <li key={round.round}>
            <span className={cn('chess-own-piece', !round.color && 'is-hole')}><ChessPiece venue={venue} color={round.color ?? 'white'} shape={round.points === 1 ? 'king' : 'pawn'} isHole={!round.color} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-5">{t`Rodada ${round.round}${round.color && bit`, de ${COLOR_NAMES[round.color]}`}`}</span>
              <strong className="block break-words leading-5">{round.points === null ? t`Jogando contra ${round.opponent}` : toSentence(describeOwnResult(round))}</strong>
            </span>
            {round.points !== null && <b>{round.points === 0.5 ? '½' : round.points}</b>}
          </li>
        ))}
      </ol>
      {/* Entre uma rodada e outra, o que já foi conferido ainda não é o total */}
      {(isOver || played.some(round => !round.isConfirmed)) && <ResultStatus isConfirmed={isOver} isFinished={isFinished} />}
    </div>
  );
}
