import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, type To } from 'react-router-dom';
import { RowBox } from '@/components/ui/row-box';
import { ModalityMini } from '@/components/venue/ModalityMini';
import type { EventModality } from '@/hooks/useEventModalities';
import { keepNumbersTogether } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { tSaved } from '@/i18n/t';

const ROW = 'flex h-full w-full items-center text-left transition-colors hover:bg-primary/5 active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

interface ModalityRowProps {
  modality: EventModality;
  fields?: CampoModelo[];
  /** Endereço que a linha abre. Sem ele, vale o `onClick`. */
  to?: To;
  state?: object;
  onClick?: () => void;
  /** Para lista comprida: linhas mais baixas */
  isCompact?: boolean;
  /** Dado curto, ao lado da categoria: "3 tentativas". Se não couber, desce inteiro. */
  detail?: string;
  /** Uma ou duas frases, em `span`: a linha inteira é um botão */
  children?: ReactNode;
}

/** Uma modalidade em qualquer lista: o desenho do lugar, o nome, a categoria e o que falta saber. Vai dentro de `RowBox`. */
export function ModalityRow({ modality: { nome, categoria }, modality, fields, to, state, onClick, isCompact, detail, children }: ModalityRowProps) {
  const className = cn(ROW, isCompact ? 'min-h-16 gap-2.5 py-2 pl-2.5 pr-2 md:gap-3 md:px-3' : 'min-h-20 gap-3 p-3');
  const content = (
    <>
      <ModalityMini modality={modality} fields={fields} className={cn(isCompact && 'max-md:h-[2.625rem] max-md:w-14')} />
      <span className={cn('min-w-0 flex-1', isCompact ? 'text-sm' : 'space-y-1')}>
        <span className="block break-words text-lg font-bold leading-6">{keepNumbersTogether(nome)}</span>
        {categoria && (
          <span className={cn('w-fit rounded-md bg-accent font-semibold text-accent-foreground first-letter:uppercase', isCompact ? 'mr-1.5 inline-block px-1.5 text-[0.8125rem]' : 'block px-2')}>{tSaved(categoria)}</span>
        )}
        {detail && <span className="inline-block">{detail}</span>}
        {children}
      </span>
      <ChevronRight className={cn('h-5 w-5 shrink-0 text-muted-foreground', isCompact && 'max-md:h-4 max-md:w-4')} aria-hidden />
    </>
  );
  return (
    <li>
      {to ? <Link to={to} state={state} className={className}>{content}</Link> : <button type="button" onClick={onClick} className={className}>{content}</button>}
    </li>
  );
}

interface ModalityGroupProps {
  title: string;
  count: number;
  /** O que falta em todas as linhas do grupo, dito uma vez só */
  hint?: string;
  children: ReactNode;
}

/** Linhas do mesmo grupo, com o título e quantas são: "Prontas (8)" */
export function ModalityGroup({ title, count, hint, children }: ModalityGroupProps) {
  const label = `${title} (${count})`;
  return (
    <section aria-label={label} className="space-y-2">
      <div>
        <h2 className="font-semibold">{label}</h2>
        {hint && <p className="text-sm font-medium text-olimpics-orange-strong">{hint}</p>}
      </div>
      <RowBox twoColumns>{children}</RowBox>
    </section>
  );
}
