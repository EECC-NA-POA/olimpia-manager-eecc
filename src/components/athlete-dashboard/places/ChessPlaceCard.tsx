import { ChessSeat } from '@/components/venue/ChessHall';
import { ChessTrail } from '@/components/venue/ChessTrail';
import { COLOR_NAMES, describePoints, isFinished, readOwnRounds } from '@/lib/boardGames';
import { describeOwnResult, getOwnPoints, isAlone, readOwnSeat, readPlannedSeat, readRoundCount } from '@/lib/chessText';
import { getFirstName } from '@/lib/names';
import { toSentence } from '@/lib/planText';
import { getPlacementRule } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { ChessVenue } from '@/lib/venues';
import { ResultStatus } from '../results/ResultStatus';
import { PlaceFrame, type PlaceCardProps } from './PlaceCard';

/** A mesa da pessoa em cada rodada e, entre uma e outra, os pontos dela. Nunca colocação nem os pontos dos outros. */
export function ChessPlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place, scores, childName } = props.item;
  const venue: ChessVenue = getModalityVenue(modality, fields) === 'checkers' ? 'checkers' : 'chess';
  const rounds = readOwnRounds(scores);
  const current = rounds.at(-1);
  /** No cartão de uma criança, quem lê é o responsável, e o nome dela já está em cima */
  const you = childName ? '' : 'você ';

  const isPlaying = !current || current.points === null;
  const seat = current ? readOwnSeat(current) : readPlannedSeat(plan, place);
  const waits = !current && isAlone(plan, place);
  if (isPlaying && seat) {
    return (
      <PlaceFrame {...props} phrase={seat.place} note={current ? 'Se o juiz trocar a mesa, ela muda aqui sozinha.' : 'A mesa pode mudar se alguém faltar. Escute a chamada.'}>
        <ChessSeat venue={venue} table={seat.table} color={seat.color} opponent={current?.opponent ?? (waits ? 'Folga' : undefined)} name={childName ? getFirstName(childName) : 'Você'} />
        <p className="pt-4 text-lg leading-6">
          {waits
            ? `Por enquanto, ${you}folga na rodada 1 e ganha 1 ponto. Se alguém chegar, ${you}joga.`
            : <>{toSentence(`${you}joga`)} de <strong>{COLOR_NAMES[seat.color]}</strong>{current ? <> contra <strong className="whitespace-nowrap">{current.opponent}</strong></> : '.'}</>}
        </p>
      </PlaceFrame>
    );
  }
  if (!current) return <PlaceFrame {...props} phrase="Rodada 1" />;

  const isOver = isFinished(scores, getPlacementRule(fields)?.key ?? 'resultado');
  const isResting = current.situation === 'Folga' && !current.isConfirmed;
  const count = readRoundCount(rounds);
  // O número e a palavra ficam na mesma linha
  const total = describePoints(getOwnPoints(rounds)).replace(' ', '\u00a0');
  return (
    <PlaceFrame
      {...props}
      phrase={isOver ? `Acabou. ${toSentence(`${you}fez ${total}`)}.` : isResting ? `Rodada ${current.round}` : `${total} em ${rounds.length === 1 ? '1 rodada' : `${rounds.length} rodadas`}`}
      note={isOver ? 'A colocação sai na premiação.'
        : current.situation === 'Não compareceu' ? 'Para jogar a próxima rodada, avise o juiz.'
        : current.round < count ? `Espere a rodada ${current.round + 1}. Ela aparece aqui sozinha.`
        : 'Se houver outra rodada, ela aparece aqui sozinha.'}
    >
      <ChessTrail venue={venue} steps={rounds} rounds={isOver ? 0 : count} />
      <div className="space-y-2 pt-4">
        {!isOver && (
          <p className="text-lg leading-6">
            {isResting ? toSentence(`${you}folga nesta rodada e ganha 1 ponto.`)
              : <>Rodada {current.round}: {you}{describeOwnResult(current)} <strong className="whitespace-nowrap">{describePoints(current.points ?? 0)}</strong></>}
          </p>
        )}
        <ResultStatus isConfirmed={isOver || current.isConfirmed} isFinished={false} />
      </div>
    </PlaceFrame>
  );
}
