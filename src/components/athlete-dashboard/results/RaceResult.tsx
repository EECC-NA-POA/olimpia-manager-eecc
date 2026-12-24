import { FinishArt } from '@/components/venue/FinishBoard';
import { FlipTime } from '@/components/venue/FlipTime';
import { Figure, paint } from '@/components/venue/Piece';
import { describePlace, getPlanText, toSentence } from '@/lib/planText';
import { getResultText, isConfirmed, LANE_KEY, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { RaceVenue } from '@/lib/venues';
import '@/styles/boards/race-result.css';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';
import { t } from '@/i18n/t';

/** O tempo em um placar de virar, com a pessoa chegando. A colocação não: ela é da premiação. */
export function RaceResult({ modality, fields, scores, isWoman = false, isFinished }: ResultArtProps) {
  const venue = getModalityVenue(modality, fields);
  const text = getPlanText(fields);
  return (
    <ul className="divide-y">
      {scores.map(({ id, prefix, heat, values }) => {
        const time = getResultText(fields, values);
        const place = describePlace(text, { heat, lane: Number(values[LANE_KEY]?.text) || null }, Infinity);
        return (
          <li key={`${id}${prefix}`} className="space-y-3 py-4 first:pt-0 last:pb-0">
            {place && <p className="font-display text-2xl font-bold leading-none text-olimpics-green-deep">{toSentence(place)}</p>}
            {!time ? (
              <p className="font-display text-3xl font-bold leading-none">{values[SITUATION_KEY]?.text ?? t('Sem tempo ainda')}</p>
            ) : venue === 'pool' || venue === 'track' ? (
              <div className={`board board-${venue} race-result`}>
                <FlipTime text={time} />
                <div className="board-lanes" aria-hidden>
                  <div className="board-lane" style={paint(3)}><Figure pose={venue === 'pool' ? 'swim' : 'win'} isWoman={isWoman} /></div>
                </div>
              </div>
            ) : <FinishArt venue={venue as RaceVenue | null} isWoman={isWoman}><FlipTime text={time} /></FinishArt>}
            <ResultStatus isConfirmed={isConfirmed(values)} isFinished={isFinished} />
          </li>
        );
      })}
    </ul>
  );
}
