import { SITUATION_KEY } from '@/lib/scoring';
import { describeSituation, OWN_SHEET } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type CriteriaEntry, getSheetTotal, isSheetDone } from './criteriaEntries';
import { PersonPicker } from './PersonPicker';

interface CriteriaPickerProps {
  entries: CriteriaEntry[];
  sheet: number;
  modelFields: CampoModelo[];
  isWork: boolean;
  /** Sem isto é só para olhar */
  onPick?: (id: string) => void;
}

/** Escolher uma pessoa na lista, ou um trabalho pelo número. Mostra só a nota desta folha. */
export function CriteriaPicker({ entries, sheet, modelFields, isWork, onPick }: CriteriaPickerProps) {
  const people = entries.map(entry => {
    const { values, situation } = entry;
    const total = getSheetTotal(values, sheet, modelFields);
    const reason = (sheet === OWN_SHEET && values[SITUATION_KEY]?.text) || situation;
    return { ...entry, isDone: isSheetDone(entry, sheet, modelFields), mark: total?.text, reason: reason && describeSituation(reason, isWork) };
  });

  if (isWork && entries.every(({ number }) => number !== null)) {
    return (
      <ul className="work-keys">
        {people.map(({ entrant, number, name, isDone, mark, reason }) => (
          <li key={entrant.id}>
            <button type="button" disabled={!onPick} className={isDone ? 'is-done' : undefined} aria-label={`${name === entrant.name ? `Trabalho ${number}, ${name}` : name}: ${mark ?? reason ?? 'falta a nota'}`} onClick={() => onPick?.(entrant.id)}>
              <strong>{number}</strong>
              <span>{mark ?? (reason ? 'Sem nota' : 'Falta')}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <PersonPicker
      people={[...people].sort((a, b) => Number(a.isDone) - Number(b.isDone)).map(({ entrant, number, name, mark, reason }) => ({
        id: entrant.id,
        label: name,
        hint: [number !== null ? `Vez ${number}` : entrant.number && `Nº ${entrant.number}`, mark ? `nota ${mark}` : reason ?? 'falta a nota'].filter(Boolean).join(', '),
        number: number === null ? entrant.number : String(number),
      }))}
      onPick={id => onPick?.(id)}
    />
  );
}
