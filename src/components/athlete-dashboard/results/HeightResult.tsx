import { BarVenue } from '@/components/venue/BarVenue';
import type { Score } from '@/lib/api/scores';
import { describeJump, formatBar, getBestBar, getHeightMarks, hasHeightConflict, isOut, mergeHeights, MISSED } from '@/lib/heights';
import { isConfirmed, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { HeightVenue } from '@/lib/venues';
import { MarkResult } from './MarkResult';
import type { ResultArtProps } from './resultArt';

/** Salto em altura e com vara: a barra na maior altura que a pessoa passou */
export function HeightResult({ modality, fields, scores, isWoman, isFinished }: ResultArtProps) {
  const place = (getModalityVenue(modality, fields) as HeightVenue | null) ?? 'bar';

  const renderMarks = (judges: Score[]) => {
    const values = mergeHeights(judges.map(score => score.values));
    const situation = values[SITUATION_KEY]?.text;
    const best = getBestBar(values);
    const isChecked = judges.every(({ values: saved }) => isConfirmed(saved));
    const isOver = isFinished || isChecked || isOut(values);
    const marks = getHeightMarks(values);
    return (
      <MarkResult
        key={judges[0].id}
        headline={situation ?? (best ? formatBar(best) : isOver ? 'Sem marca válida' : 'Ainda sem marca')}
        columns={2}
        lines={situation ? [] : marks.flatMap(({ bar, text }, index) => {
          const hasChance = !isOver && index === marks.length - 1 && text.endsWith(MISSED);
          const jump = hasChance ? 'ainda não passou' : describeJump(text);
          return jump ? [{ label: formatBar(bar), text: jump, isBest: bar === best }] : [];
        })}
        isConfirmed={isChecked}
        isFinished={isFinished}
      >
        {best && <BarVenue place={place} bar={best} label={`Passou a barra em ${formatBar(best)}`} isWoman={isWoman ?? modality.id % 2 === 0} color={modality.id} />}
      </MarkResult>
    );
  };
  return <>{(hasHeightConflict(scores.map(({ values }) => values)) ? scores.map(score => [score]) : [scores]).map(renderMarks)}</>;
}
