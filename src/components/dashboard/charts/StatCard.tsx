import type { ReactNode } from 'react';
import { joinNames } from '@/lib/text';
import { cn } from '@/lib/utils';
import { QuerySection, type QuerySectionProps } from '../components/QuerySection';
import { t } from '@/i18n/t';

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
      {hiddenCount > 0 ? <>{t`${names.slice(0, max).join(', ')} e mais\u00A0${hiddenCount}`}</> : joinNames(names)}
    </p>
  );
}

/**
 * Enquanto carrega, o cartão já ocupa o seu lugar. O aviso de erro traz a própria moldura.
 * Quando só a atualização falha, quem avisa é a página, uma vez só (veja `EventNumbers`).
 */
export function CardQuery<T>(props: QuerySectionProps<T>) {
  const { data, isError, fetchStatus } = props.query;
  if (data !== undefined) return <>{props.children(data)}</>;
  return isError || fetchStatus === 'paused' ? <QuerySection {...props} /> : <StatCard><QuerySection {...props} /></StatCard>;
}

interface HeroCardProps {
  value: string;
  /** O que o número conta: "pessoas no evento" */
  label: string;
  note?: string | null;
  /** As colunas: embaixo no celular, ao lado no computador */
  children: ReactNode;
  action?: ReactNode;
  /** O que a ação abre, na largura toda */
  footer?: ReactNode;
}

/** O número da tela. Um só por página, em duas colunas da grade: todo o resto é menor que ele. */
export function HeroCard({ value, label, note, children, action, footer }: HeroCardProps) {
  return (
    <StatCard className="lg:col-span-2 lg:grid lg:grid-cols-[19rem_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <div>
        <h2>
          <span className="block font-display text-7xl font-bold leading-[0.85] text-olimpics-green-deep">{value}</span>{' '}
          <span className="mt-3 block text-lg font-medium">{label}</span>
        </h2>
        {note && <p className="mt-1 text-muted-foreground">{note}</p>}
      </div>
      <div className="mt-6 lg:row-span-2 lg:mt-0">{children}</div>
      {action && <div className="mt-4 lg:col-start-1 lg:row-start-2 lg:self-end">{action}</div>}
      {footer && <div className="mt-4 lg:col-span-2">{footer}</div>}
    </StatCard>
  );
}
