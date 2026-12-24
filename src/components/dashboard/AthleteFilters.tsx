import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';
import { SearchInput } from './components/SearchInput';
import { t } from '@/i18n/t';

export interface AthleteFilterValues {
  name: string;
  branch: string;
  payment: string;
}

export const NO_ATHLETE_FILTERS: AthleteFilterValues = { name: '', branch: 'all', payment: 'all' };

interface AthleteFiltersProps {
  filters: AthleteFilterValues;
  onChange: (filters: AthleteFilterValues) => void;
  branches: { id: string; nome: string }[];
}

const PAYMENT_STATUSES = ['confirmado', 'pendente', 'isento', 'cancelado'];

export function AthleteFilters({ filters, onChange, branches }: AthleteFiltersProps) {
  const id = useId();
  const hasManyBranches = branches.length > 1;

  return (
    <div className={cn('grid grid-cols-2 items-end gap-3', hasManyBranches ? 'lg:grid-cols-[minmax(0,1fr)_220px_220px]' : 'lg:grid-cols-[minmax(0,1fr)_220px]')}>
      <div className="col-span-2 lg:col-span-1">
        <SearchInput value={filters.name} onChange={name => onChange({ ...filters, name })} />
      </div>

      {hasManyBranches && (
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-branch`}>{t('Sede')}</Label>
          <Select value={filters.branch} onValueChange={branch => onChange({ ...filters, branch })}>
            <SelectTrigger id={`${id}-branch`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('Todas')}</SelectItem>
              {branches.map(branch => (
                <SelectItem key={branch.id} value={branch.id}>{branch.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className={cn('min-w-0 space-y-1.5', !hasManyBranches && 'col-span-2 lg:col-span-1')}>
        <Label htmlFor={`${id}-payment`}>{t('Pagamento')}</Label>
        <Select value={filters.payment} onValueChange={payment => onChange({ ...filters, payment })}>
          <SelectTrigger id={`${id}-payment`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('Todos')}</SelectItem>
            {PAYMENT_STATUSES.map(status => (
              <SelectItem key={status} value={status}>{getPaymentStatusDisplay(status).short}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
