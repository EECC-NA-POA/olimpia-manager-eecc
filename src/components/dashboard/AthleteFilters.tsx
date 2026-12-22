import { useId } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';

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

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4 md:grid-cols-3 md:gap-4">
      <div className="col-span-2 space-y-2 md:col-span-1">
        <Label htmlFor={`${id}-name`}>Nome</Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={`${id}-name`}
            type="search"
            placeholder="Buscar por nome"
            value={filters.name}
            onChange={event => onChange({ ...filters, name: event.target.value })}
            className="pl-9"
          />
        </div>
      </div>

      {branches.length > 1 && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-branch`}>Sede</Label>
          <Select value={filters.branch} onValueChange={branch => onChange({ ...filters, branch })}>
            <SelectTrigger id={`${id}-branch`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {branches.map(branch => (
                <SelectItem key={branch.id} value={branch.id}>{branch.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className={cn('space-y-2', branches.length <= 1 && 'col-span-2 md:col-span-1')}>
        <Label htmlFor={`${id}-payment`}>Pagamento</Label>
        <Select value={filters.payment} onValueChange={payment => onChange({ ...filters, payment })}>
          <SelectTrigger id={`${id}-payment`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {PAYMENT_STATUSES.map(status => (
              <SelectItem key={status} value={status}>{getPaymentStatusDisplay(status).label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
