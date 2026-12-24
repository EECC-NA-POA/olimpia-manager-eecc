import { ChevronRight } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useIsMobile } from '@/hooks/use-mobile';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { getBranchStats } from '@/lib/eventStats';
import { countText } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { AthleteManagement, BranchMoney } from '@/types/api';
import { formatToCurrency } from '@/utils/formatters';
import type { AthleteFilterValues } from '../AthleteFilters';
import { RankedBars } from '../charts/RankedBars';
import { CardQuery, StatCard } from '../charts/StatCard';
import { showNumber } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

const MARKERS: Record<AthleteManagement['status_pagamento'], string> = {
  confirmado: 'bg-primary',
  pendente: 'bg-olimpics-orange-primary',
  isento: 'bg-input',
  cancelado: 'border-2 border-input',
};
const STATUSES = Object.keys(MARKERS) as AthleteManagement['status_pagamento'][];

interface PaymentCardsProps {
  people: AthleteManagement[];
  analytics: UseQueryResult<BranchMoney[]>;
  /** A delegação paga; a organização recebe */
  isDelegation?: boolean;
  isOver: boolean;
  onOpenAthletes: (filters: Partial<AthleteFilterValues>) => void;
}

export function PaymentCards({ people, analytics, isDelegation, isOver, onOpenAthletes }: PaymentCardsProps) {
  const isMobile = useIsMobile();
  const missing = t`${isOver ? bit`Faltou` : bit`Falta`} ${isDelegation ? bit`pagar` : bit`receber`}`;
  return (
    <CardQuery query={analytics} errorMessage={t('Não foi possível carregar os valores')}>
      {money => {
        const branches = getBranchStats([], people, money);
        const debtors = branches.filter(({ amountDue }) => amountDue > 0).sort((a, b) => b.amountDue - a.amountDue);
        return (
          <>
            <PaymentsCard people={people} money={money} missing={missing} onOpenAthletes={onOpenAthletes} />
            {branches.length > 1 && debtors.length > 0 && (
              <StatCard title={t`${missing} ${isDelegation ? bit`em` : bit`de`} ${countText(debtors.length, t('sede'), t('sedes'))}`}>
                <RankedBars
                  barClassName="bg-olimpics-orange-primary"
                  initialCount={isMobile ? 3 : 5}
                  items={debtors.map(({ id, nome, amountDue, unconfirmed }) => ({
                    id,
                    name: nome,
                    value: amountDue,
                    label: formatToCurrency(amountDue),
                    detail: countText(unconfirmed, t('pessoa'), t('pessoas')),
                    onSelect: () => onOpenAthletes({ branch: id, payment: 'pendente' }),
                  }))}
                />
              </StatCard>
            )}
          </>
        );
      }}
    </CardQuery>
  );
}

interface PaymentsCardProps extends Pick<PaymentCardsProps, 'people' | 'onOpenAthletes'> {
  money: BranchMoney[];
  missing: string;
}

function PaymentsCard({ people, money, missing, onOpenAthletes }: PaymentsCardProps) {
  const sum = (key: 'valor_total_pago' | 'valor_total_pendente') => money.reduce((total, branch) => total + (Number(branch[key]) || 0), 0);
  const amounts = { confirmado: sum('valor_total_pago'), pendente: sum('valor_total_pendente') };
  const groups = STATUSES
    .map(status => ({ status, count: people.filter(({ status_pagamento }) => status_pagamento === status).length }))
    .filter(({ count }) => count > 0);
  const unconfirmed = groups.find(({ status }) => status === 'pendente')?.count ?? 0;
  const title = amounts.pendente > 0 ? `${missing} ${formatToCurrency(amounts.pendente)}`
    : unconfirmed > 0 ? t`${countText(unconfirmed, t('pessoa'), t('pessoas'))} com pagamento ainda não confirmado`
    : t('Todos os pagamentos estão em dia');

  return (
    <StatCard title={title}>
      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded" aria-hidden>
        {groups.map(({ status, count }) => <div key={status} className={cn('min-w-1', MARKERS[status])} style={{ flexGrow: count }} />)}
      </div>
      <ul className="mt-2 divide-y">
        {groups.map(({ status, count }) => (
          <li key={status}>
            <button
              type="button"
              onClick={() => onOpenAthletes({ payment: status })}
              className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-1.5 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className={cn('h-3.5 w-3.5 shrink-0 rounded', MARKERS[status])} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block">{getPaymentStatusDisplay(status).label}</span>
                {status === 'isento'
                  ? <span className="block text-sm text-muted-foreground">{t('Nada a pagar')}</span>
                  : status !== 'cancelado' && amounts[status] > 0 && <span className="block text-sm text-muted-foreground">{formatToCurrency(amounts[status])}</span>}
              </span>
              <span className="shrink-0 text-lg font-semibold tabular-nums">{showNumber(count)}<span className="sr-only"> {count === 1 ? t('pessoa') : t('pessoas')}</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </StatCard>
  );
}
