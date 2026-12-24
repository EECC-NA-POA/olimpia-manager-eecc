import type { Score } from '@/lib/api/scores';
import { formatSaved, SITUATION_KEY } from '@/lib/scoring';
import { describeSituation, getCriteria, getMarks, OWN_SHEET, SHEETS } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { getSheetTotal } from './criteriaEntries';
import { t, tSaved } from '@/i18n/t';

interface SheetMarksProps {
  values: Score['values'];
  modelFields: CampoModelo[];
  isWork: boolean;
}

/** As notas na mesma ordem das colunas do papel, uma linha por folha: é só passar o dedo e comparar */
export function SheetMarks({ values, modelFields, isWork }: SheetMarksProps) {
  const { parts } = getCriteria(modelFields)!;
  const situation = values[SITUATION_KEY]?.text;
  const sheets = SHEETS.flatMap(sheet => {
    const total = sheet === OWN_SHEET && situation ? null : getSheetTotal(values, sheet, modelFields);
    return total ? [{ sheet, total, marks: getMarks(values, sheet, parts) }] : [];
  });
  return (
    <span className="mt-1 grid gap-2">
      {situation && <span className="font-semibold">{describeSituation(situation, isWork)}</span>}
      {sheets.map(({ sheet, total, marks }) => (
        <span key={sheet} className="block">
          <span className="block text-sm">{sheet === OWN_SHEET ? t('Sua nota') : t`Jurado ${sheet}`}</span>
          <span className="flex flex-wrap items-center gap-1 font-display text-xl font-bold leading-7 tabular-nums">
            {parts.map(part => (
              <span key={part.id} className="min-w-8 rounded border bg-white px-1 text-center">
                <span className="sr-only">{tSaved(part.rotulo_campo)}: </span>
                {marks[part.chave_campo] ? formatSaved(part, marks[part.chave_campo].text) : '-'}
              </span>
            ))}
            <span className="pl-1"><span aria-hidden>= </span><span className="sr-only">{t('Total:')} </span>{total.text}</span>
          </span>
        </span>
      ))}
    </span>
  );
}
