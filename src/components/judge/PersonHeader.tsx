import { SITUATION_KEY } from '@/lib/scoring';
import type { MarkEntry } from './useMarks';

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
