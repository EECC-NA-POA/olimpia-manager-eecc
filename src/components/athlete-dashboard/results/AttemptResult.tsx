import { type MarkPlace, MarksVenue } from '@/components/venue/MarksVenue';
import type { Score } from '@/lib/api/scores';
import { formatMeters, getBest, hasConflict, listMarks, mergeJudges } from '@/lib/attempts';
import { FOUL, getCalculation, getScoringFields, isConfirmed, PASS, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { MarkResult } from './MarkResult';
import type { ResultArtProps } from './resultArt';
import { t, tAs, tSaved } from '@/i18n/t';

const describe = (text = '', isOver: boolean) =>
  text === FOUL.text ? t('queimou') : text === PASS.text || (!text && isOver) ? t('não fez') : text || t('ainda não');

/** Saltos em distância e lançamentos: as tentativas no lugar da prova */
export function AttemptResult({ modality, fields, scores, isWoman, isFinished }: ResultArtProps) {
  const calculation = getCalculation(getScoringFields(fields));
  const parts = calculation?.parts ?? [];
  const place = getModalityVenue(modality, fields) as MarkPlace | null;

  const renderMarks = (judges: Score[]) => {
    const values = mergeJudges(judges, {});
    const situation = values[SITUATION_KEY]?.text;
    const getMeters = (part: CampoModelo) => listMarks(values, [part])[0] ?? null;
    // Nota antiga pode ter só o resultado, sem as tentativas
    const isOnlyResult = !calculation || parts.every(({ chave_campo: key }) => !values[key]);
    const best = isOnlyResult ? values[calculation?.result.chave_campo ?? 'resultado'] : getBest(calculation, values);
    const shown = isOnlyResult ? [] : parts.filter(({ chave_campo: key, metadados }) => values[key] || !metadados?.final);
    const isChecked = judges.every(({ values: saved }) => isConfirmed(saved));
    const isOver = isFinished || isChecked || shown.every(({ chave_campo: key }) => values[key]);
    const bestPart = best ? shown.find(part => getMeters(part) === best.value) : undefined;
    const marks = isOnlyResult ? [{ number: 1, meters: best?.value ?? null }] : shown.map(part => ({ number: parts.indexOf(part) + 1, meters: getMeters(part) }));
    return (
      <MarkResult
        key={judges[0].id}
        headline={(situation && tSaved(situation)) ?? best?.text ?? (isOver ? t('Sem marca válida') : t('Ainda sem marca'))}
        lines={situation ? [] : shown.map(part => ({ label: tAs('tentativa')`${parts.indexOf(part) + 1}ª`, text: describe(values[part.chave_campo]?.text, isOver), isBest: part === bestPart }))}
        isConfirmed={isChecked}
        isFinished={isFinished}
      >
        {!situation && best && place && (
          <MarksVenue
            place={place}
            marks={marks}
            focus={bestPart ? parts.indexOf(bestPart) + 1 : 1}
            label={t`A melhor marca foi ${formatMeters(best.value)}`}
            isWoman={isWoman ?? modality.id % 2 === 0}
            color={modality.id}
          />
        )}
      </MarkResult>
    );
  };
  // Dois juízes com valores diferentes: o atleta vê os dois, como na lista
  return <>{(hasConflict(scores, parts) ? scores.map(score => [score]) : [scores]).map(renderMarks)}</>;
}
