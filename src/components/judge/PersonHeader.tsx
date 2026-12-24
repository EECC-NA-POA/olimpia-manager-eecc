import { SITUATION_KEY } from '@/lib/scoring';
import type { MarkEntry } from './useMarks';
import { bit, t } from '@/i18n/t';

export const getPersonLabel = ({ person: { number, name } }: MarkEntry) => number ? t`Nº ${number}, ${name}` : name;

/** Em que ponto está a chamada e quem já pode se preparar. Uma linha só: em duas, empurraria os botões. */
export const TurnLine = ({ text, after }: { text: string; after?: MarkEntry }) => (
  <span className="block truncate">{t`${text}${after && bit`. Depois: ${getPersonLabel(after)}`}`}</span>
);

/** Quem é chamado agora, em letra grande */
export const PersonHeader = ({ entry: { person, values, isChecked } }: { entry: MarkEntry }) => (
  <>
    <div aria-live="polite">
      <p className="text-sm">{t`${person.number ? bit`Nº ${person.number}` : bit`Sem número`}${person.branchName && bit`, ${person.branchName}`}`}</p>
      <p className="line-clamp-2 break-words text-2xl font-bold leading-tight [@media(max-height:600px)]:line-clamp-1 [@media(max-height:600px)]:text-xl">{person.name}</p>
    </div>
    {isChecked && <p className="text-sm text-amber-900">{t('Já conferido. Se mudar, confira de novo.')}</p>}
    {values[SITUATION_KEY] && (
      <p className="text-sm font-medium text-amber-900">{t`${values[SITUATION_KEY].text}. Se lançar, volta a valer.`}</p>
    )}
  </>
);
