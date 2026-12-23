import { SITUATION_KEY } from '@/lib/scoring';
import type { MarkEntry } from './useMarks';

export const getPersonLabel = ({ person: { number, name } }: MarkEntry) => number ? `Nº ${number}, ${name}` : name;

/** Em que ponto está a chamada e quem já pode se preparar. Uma linha só: em duas, empurraria os botões. */
export const TurnLine = ({ text, after }: { text: string; after?: MarkEntry }) => (
  <span className="block truncate">{text}{after && `. Depois: ${getPersonLabel(after)}`}</span>
);

/** Quem é chamado agora, em letra grande */
export const PersonHeader = ({ entry: { person, values, isChecked } }: { entry: MarkEntry }) => (
  <>
    <div aria-live="polite">
      <p className="text-sm">{person.number ? `Nº ${person.number}` : 'Sem número'}{person.branchName && `, ${person.branchName}`}</p>
      <p className="line-clamp-2 break-words text-2xl font-bold leading-tight [@media(max-height:600px)]:line-clamp-1 [@media(max-height:600px)]:text-xl">{person.name}</p>
    </div>
    {isChecked && <p className="text-sm text-amber-900">Já foi conferido. Se mudar, volta a aparecer como não conferido.</p>}
    {values[SITUATION_KEY] && (
      <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{values[SITUATION_KEY].text}. Se lançar uma marca, volta a valer.</p>
    )}
  </>
);
