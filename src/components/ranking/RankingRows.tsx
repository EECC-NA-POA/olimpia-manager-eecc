import { type ReactNode, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Entrant } from '@/hooks/useEntrants';
import type { Ranked, Unranked } from '@/lib/ranking';
import { cn } from '@/lib/utils';

/** Com mais gente do que isto, o resto aparece quando alguém pede */
const PAGE = 20;
const BOX = 'overflow-hidden rounded-xl border bg-card';

interface PersonProps {
  entrant: Entrant;
  /** Embaixo do nome: o desempate, o motivo ou o que falta */
  text?: string;
  isUnchecked?: boolean;
  before?: ReactNode;
  after?: ReactNode;
}

const Person = ({ entrant: { name, number, branchName }, text, isUnchecked, before, after }: PersonProps) => (
  <li className="flex items-center gap-2.5 px-3 py-2.5">
    {before}
    <div className="min-w-0 flex-1">
      <p className="break-words font-semibold leading-5">{name}</p>
      <p className="text-sm text-gray-700">{[number && `Nº ${number}`, branchName].filter(Boolean).join(', ')}</p>
      {text && <p className="whitespace-pre-line text-pretty text-sm">{text}</p>}
      {isUnchecked && (
        <p className="flex items-center gap-1 text-sm font-medium text-olimpics-orange-strong">
          <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden />
          Falta conferir
        </p>
      )}
    </div>
    {after}
  </li>
);

interface RankedListProps {
  /** "Pódio" ou "Colocação" */
  label: string;
  ranked: Ranked[];
  people: Map<string, Entrant>;
  /** Quantos têm colocação, com os do pódio */
  total: number;
  /** Só para o leitor de tela: quem vê a tela já leu no desenho */
  isHidden?: boolean;
}

export function RankedList({ label, ranked, people, total, isHidden }: RankedListProps) {
  const [showsAll, setShowsAll] = useState(false);
  if (ranked.length === 0) return null;
  const shown = showsAll ? ranked : ranked.slice(0, PAGE);
  return (
    <section aria-label={label} className={isHidden ? 'sr-only' : undefined}>
      <ol className={`divide-y ${BOX}`}>
        {shown.map(({ id, place, result, detail, isConfirmed, isOpen }) => (
          <Person
            key={id}
            entrant={people.get(id)!}
            text={detail}
            isUnchecked={!isConfirmed && !isOpen}
            before={<strong className="w-10 shrink-0 text-center font-display text-[28px] leading-8 tabular-nums">{place}º</strong>}
            after={<strong className={cn('max-w-[45%] shrink-0 text-right font-display leading-6 tabular-nums', result.length > 8 ? 'text-xl' : 'text-2xl')}>{result}</strong>}
          />
        ))}
      </ol>
      {shown.length < ranked.length && (
        <Button variant="outline" className="mt-3 h-12 w-full text-base" onClick={() => setShowsAll(true)}>Mostrar todas ({total})</Button>
      )}
    </section>
  );
}

interface PeopleSectionProps {
  title: string;
  list: Unranked[];
  people: Map<string, Entrant>;
}

/** Quem não tem número, com o motivo. A ordem não importa: onde couber, ficam dois ou mais por linha. */
export const PeopleSection = ({ title, list, people }: PeopleSectionProps) => list.length > 0 && (
  <section aria-label={title}>
    <h2 className="mb-2 text-lg font-bold">{title} ({list.length})</h2>
    <ul className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-px [&>li]:shadow-[0_0_0_1px_hsl(var(--border))] ${BOX}`}>
      {list.map(({ id, text, isConfirmed }) => <Person key={id} entrant={people.get(id)!} text={text} isUnchecked={isConfirmed === false} />)}
    </ul>
  </section>
);
