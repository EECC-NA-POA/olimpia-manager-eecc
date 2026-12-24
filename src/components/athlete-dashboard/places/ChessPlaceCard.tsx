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
import { bit, rich, t } from '@/i18n/t';

/** A mesa da pessoa em cada rodada e, entre uma e outra, os pontos dela. Nunca colocação nem os pontos dos outros. */
export function ChessPlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place, scores, childName } = props.item;
  const venue: ChessVenue = getModalityVenue(modality, fields) === 'checkers' ? 'checkers' : 'chess';
  const rounds = readOwnRounds(scores);
  const current = rounds.at(-1);
  /** No cartão de uma criança, quem lê é o responsável, e o nome dela já está em cima */
  const isChild = !!childName;

  const isPlaying = !current || current.points === null;
  const seat = current ? readOwnSeat(current) : readPlannedSeat(plan, place);
  const waits = !current && isAlone(plan, place);
  if (isPlaying && seat) {
    return (
      <PlaceFrame {...props} phrase={seat.place} note={current ? t('Se o juiz trocar a mesa, ela muda aqui sozinha.') : t('A mesa pode mudar se alguém faltar. Escute a chamada.')}>
        <ChessSeat venue={venue} table={seat.table} color={seat.color} opponent={current?.opponent ?? (waits ? t('Folga') : undefined)} name={childName ? getFirstName(childName) : t('Você')} />
        <p className="pt-4 text-lg leading-6">
          {waits
            ? isChild ? t('Por enquanto, folga na rodada 1 e ganha 1 ponto. Se alguém chegar, joga.') : t('Por enquanto, você folga na rodada 1 e ganha 1 ponto. Se alguém chegar, você joga.')
            : <>{rich`${isChild ? bit`Joga` : bit`Você joga`} de ${<strong>{COLOR_NAMES[seat.color]}</strong>}`}{current ? <> {rich`contra ${<strong className="whitespace-nowrap">{current.opponent}</strong>}`}</> : '.'}</>}
        </p>
      </PlaceFrame>
    );
  }
  if (!current) return <PlaceFrame {...props} phrase={t('Rodada 1')} />;

  const isOver = isFinished(scores, getPlacementRule(fields)?.key ?? 'resultado');
  const isResting = current.situation === 'Folga' && !current.isConfirmed;
  const count = readRoundCount(rounds);
  // O número e a palavra ficam na mesma linha
  const total = describePoints(getOwnPoints(rounds)).replace(' ', '\u00a0');
  return (
    <PlaceFrame
      {...props}
      phrase={isOver ? isChild ? t`Acabou. Fez ${total}.` : t`Acabou. Você fez ${total}.` : isResting ? t`Rodada ${current.round}` : t`${total} em ${rounds.length === 1 ? bit`1 rodada` : bit`${rounds.length} rodadas`}`}
      note={isOver ? t('A colocação sai na premiação.')
        : current.situation === 'Não compareceu' ? t('Para jogar a próxima rodada, avise o juiz.')
        : current.round < count ? t`Espere a rodada ${current.round + 1}. Ela aparece aqui sozinha.`
        : t('Se houver outra rodada, ela aparece aqui sozinha.')}
    >
      <ChessTrail venue={venue} steps={rounds} rounds={isOver ? 0 : count} />
      <div className="space-y-2 pt-4">
        {!isOver && (
          <p className="text-lg leading-6">
            {isResting ? isChild ? t('Folga nesta rodada e ganha 1 ponto.') : t('Você folga nesta rodada e ganha 1 ponto.')
              : <>{rich`Rodada ${current.round}: ${isChild ? describeOwnResult(current) : bit`você ${describeOwnResult(current)}`} ${<strong className="whitespace-nowrap">{describePoints(current.points ?? 0)}</strong>}`}</>}
          </p>
        )}
        <ResultStatus isConfirmed={isOver || current.isConfirmed} isFinished={false} />
      </div>
    </PlaceFrame>
  );
}
