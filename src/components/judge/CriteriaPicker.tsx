import { SITUATION_KEY } from '@/lib/scoring';
import { describeSituation, OWN_SHEET } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type CriteriaEntry, getSheetTotal, isSheetDone } from './criteriaEntries';
import { PersonPicker } from './PersonPicker';
import { type CriteriaDrafts, getDraftId } from './useCriteriaDrafts';
import { bit, t } from '@/i18n/t';

interface CriteriaPickerProps {
  entries: CriteriaEntry[];
  sheet: number;
  modelFields: CampoModelo[];
  isWork: boolean;
  /** Nota começada e não enviada: a pessoa volta para o começo da lista */
  drafts: CriteriaDrafts['drafts'];
  /** Sem isto é só para olhar */
  onPick?: (id: string) => void;
}

/** Escolher uma pessoa na lista, ou um trabalho pelo número. Mostra só a nota desta folha. */
export function CriteriaPicker({ entries, sheet, modelFields, isWork, drafts, onPick }: CriteriaPickerProps) {
  const people = entries.map(entry => {
    const { values, situation } = entry;
    const total = getSheetTotal(values, sheet, modelFields);
    const reason = (sheet === OWN_SHEET && values[SITUATION_KEY]?.text) || situation;
    const isUnsent = !!drafts[getDraftId(sheet, entry.entrant.id)];
    const text = total ? t`nota ${total.text}` : reason ? describeSituation(reason, isWork) : t('falta a nota');
    return {
      ...entry,
      isDone: !isUnsent && isSheetDone(entry, sheet, modelFields),
      text: isUnsent ? t('nota não enviada') : text,
      short: isUnsent ? t('Enviar') : total?.text ?? (reason ? t('Sem nota') : t('Falta')),
    };
  });

  if (isWork && entries.every(({ number }) => number !== null)) {
    return (
      <ul className="work-keys">
        {people.map(({ entrant, number, name, isDone, text, short }) => (
          <li key={entrant.id}>
            <button type="button" disabled={!onPick} className={isDone ? 'is-done' : undefined} aria-label={t`${name === entrant.name ? bit`Trabalho ${number}, ${name}` : name}: ${text}`} onClick={() => onPick?.(entrant.id)}>
              <strong>{number}</strong>
              <span>{short}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }
  const rows = [...people].sort((a, b) => Number(a.isDone) - Number(b.isDone)).map(({ entrant, number, name, text }) => ({
    id: entrant.id,
    label: name,
    hint: [number !== null ? t`Vez ${number}` : entrant.number && t`Nº ${entrant.number}`, text].filter(Boolean).join(', '),
    number: number === null ? entrant.number : String(number),
  }));
  if (onPick) return <PersonPicker people={rows} onPick={onPick} />;
  return (
    <ul className="divide-y rounded-xl border">
      {rows.map(({ id, label, hint }) => <li key={id} className="break-words px-4 py-3"><strong className="block">{label}</strong>{hint}</li>)}
    </ul>
  );
}
