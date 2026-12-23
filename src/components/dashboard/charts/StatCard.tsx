import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { QuerySection, type QuerySectionProps } from '../components/QuerySection';

interface StatCardProps {
  /** A resposta, não o assunto: "Falta receber R$ 14.090,90" */
  title?: string;
  className?: string;
  children?: ReactNode;
}

export function StatCard({ title, className, children }: StatCardProps) {
  return (
    <section className={cn('rounded-xl border bg-card p-4 md:p-6', className)}>
      {title && <h2 className="break-words font-display text-[1.75rem] font-bold leading-[1.1] text-olimpics-green-deep">{title}</h2>}
      {children}
    </section>
  );
}

export const StatLabel = ({ children }: { children: ReactNode }) => (
  <h3 className="mt-4 text-sm font-semibold text-muted-foreground">{children}</h3>
);

/** Quem ficou de fora, pelo nome. Lista grande termina em "e mais 12" */
export function NameList({ label, names, max }: { label?: ReactNode; names: string[]; max: number }) {
  const hiddenCount = names.length - max;
  return (
    <p className="mt-2 break-words">
      {label && <strong className="font-semibold">{label} </strong>}
      {names.slice(0, max).join(', ')}
      {hiddenCount > 0 && <> e mais&nbsp;{hiddenCount}</>}
    </p>
  );
}

/**
 * Enquanto carrega, o cartão já ocupa o seu lugar. O aviso de erro traz a própria moldura.
 * Quando só a atualização falha, quem avisa é a página, uma vez só (veja `EventNumbers`).
 */
export function CardQuery<T>(props: QuerySectionProps<T>) {
  const { data, isError } = props.query;
  if (data !== undefined) return <>{props.children(data)}</>;
  return isError ? <QuerySection {...props} /> : <StatCard><QuerySection {...props} /></StatCard>;
}

interface HeroCardProps {
  value: string;
  /** O que o número conta: "pessoas no evento" */
  label: string;
  note?: string | null;
  className?: string;
  /** As colunas: embaixo no celular, ao lado no computador */
  children: ReactNode;
  action?: ReactNode;
  /** O que a ação abre, na largura toda */
  footer?: ReactNode;
}

/** O número da tela. Um só por página: todo o resto é menor que ele. */
export function HeroCard({ value, label, note, className, children, action, footer }: HeroCardProps) {
  return (
    <StatCard className={cn('md:grid md:grid-cols-[19rem_1fr] md:grid-rows-[auto_1fr] md:gap-x-8', className)}>
      <div>
        <h2>
          <span className="block font-display text-7xl font-bold leading-[0.85] text-olimpics-green-deep">{value}</span>{' '}
          <span className="mt-3 block text-lg font-medium">{label}</span>
        </h2>
        {note && <p className="mt-1 text-muted-foreground">{note}</p>}
      </div>
      <div className="mt-6 md:row-span-2 md:mt-0">{children}</div>
      {action && <div className="mt-4 md:col-start-1 md:row-start-2 md:self-end">{action}</div>}
      {footer && <div className="mt-4 md:col-span-2">{footer}</div>}
    </StatCard>
  );
}
