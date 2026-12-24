import { type ReactNode, useRef, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import type { Entrant } from '@/hooks/useEntrants';
import type { Ranked, Unranked } from '@/lib/ranking';
import { cn } from '@/lib/utils';
import { t, tSaved } from '@/i18n/t';

/** Com mais gente do que isto, o resto aparece quando alguém pede */
const PAGE = 20;

interface LongListProps {
  className: string;
  /** Quantos dizer no botão, quando parte deles está em outro lugar da tela */
  total?: number;
  children: ReactNode[];
}

function LongList({ className, total, children }: LongListProps) {
  const list = useRef<HTMLOListElement>(null);
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? children : children.slice(0, PAGE);

  const showAll = () => {
    flushSync(() => setShowsAll(true));
    // O botão some: quem usa teclado ou leitor de tela continua da primeira linha nova
    const firstNew = list.current!.children[PAGE] as HTMLElement;
    firstNew.tabIndex = -1;
    firstNew.focus();
  };

  return (
    <>
      <ol ref={list} className={cn('overflow-hidden rounded-xl border bg-card', className)}>{shown}</ol>
      {shown.length < children.length && (
        <Button variant="outline" className="mt-3 h-12 w-full text-base" onClick={showAll}>{t`Mostrar todas (${total ?? children.length})`}</Button>
      )}
    </>
  );
}

interface PersonProps {
  entrant: Entrant;
  /** Embaixo do nome: o desempate, o motivo ou o que falta */
  text?: string;
  isUnchecked?: boolean;
  place?: ReactNode;
  result?: string;
}

const Person = ({ entrant: { name, number, branchName }, text, isUnchecked, place, result }: PersonProps) => (
  <li className="flex items-center gap-2.5 px-3 py-2.5">
    {place}
    {/* O nome pede a largura da maior palavra dele: se ela não couber ao lado do resultado, ele desce */}
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
      <div className="w-min min-w-0 flex-auto">
        <p className="break-words font-semibold leading-5">{name}</p>
        <p className="text-sm text-gray-700">{[number && t`Nº ${number}`, branchName].filter(Boolean).join(', ')}</p>
        {text && <p className="whitespace-pre-line text-pretty text-sm">{tSaved(text)}</p>}
        {isUnchecked && (
          <p className="flex items-center gap-1 text-sm font-medium text-olimpics-orange-strong">
            <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden />
            {t('Falta conferir')}
          </p>
        )}
      </div>
      {result && <strong className={cn('font-display leading-6 tabular-nums', result.length > 8 ? 'text-xl' : 'text-2xl')}>{result}</strong>}
    </div>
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

export const RankedList = ({ label, ranked, people, total, isHidden }: RankedListProps) => ranked.length > 0 && (
  <section aria-label={label} className={isHidden ? 'sr-only' : undefined}>
    <LongList className="divide-y" total={total}>
      {ranked.map(({ id, place, result, detail, isConfirmed, isOpen }) => (
        <Person
          key={id}
          entrant={people.get(id)!}
          text={detail}
          isUnchecked={!isConfirmed && !isOpen}
          place={<strong className={cn('shrink-0 text-center font-display text-[28px] leading-8 tabular-nums', total > 99 ? 'w-14' : 'w-10')}>{t`${place}º`}</strong>}
          result={result}
        />
      ))}
    </LongList>
  </section>
);

interface PeopleSectionProps {
  title: string;
  list: Unranked[];
  people: Map<string, Entrant>;
}

/** Quem não tem número, com o motivo. A ordem não importa: onde couber, ficam dois ou mais por linha. */
export const PeopleSection = ({ title, list, people }: PeopleSectionProps) => list.length > 0 && (
  <section aria-label={title}>
    <h2 className="mb-2 text-lg font-bold">{title} ({list.length})</h2>
    <LongList className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-px [&>li]:shadow-[0_0_0_1px_hsl(var(--border))]">
      {list.map(({ id, text, isConfirmed }) => <Person key={id} entrant={people.get(id)!} text={text} isUnchecked={isConfirmed === false} />)}
    </LongList>
  </section>
);
