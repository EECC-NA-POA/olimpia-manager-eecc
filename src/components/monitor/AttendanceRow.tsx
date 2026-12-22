import { Check, Clock, X } from 'lucide-react';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { cn } from '@/lib/utils';

const OPTIONS = [
  { status: 'presente', label: 'Presente', icon: Check, active: 'border-green-700 bg-green-700 text-white' },
  { status: 'atrasado', label: 'Atrasado', icon: Clock, active: 'border-amber-700 bg-amber-700 text-white' },
  { status: 'ausente', label: 'Ausente', icon: X, active: 'border-red-700 bg-red-700 text-white' },
] as const;

interface AttendanceRowProps {
  athlete: NumberedAthlete;
  status: AttendanceStatus | undefined;
  disabled: boolean;
  onChange: (status: AttendanceStatus) => void;
}

export const AttendanceRow = ({ athlete, status, disabled, onChange }: AttendanceRowProps) => (
  <li role="group" aria-label={athlete.name} className="space-y-2 rounded-xl border bg-card p-3">
    <div>
      <p className="break-words font-semibold">{athlete.name}</p>
      <p className="text-sm text-muted-foreground">{[athlete.number && `Nº ${athlete.number}`, athlete.branchName].filter(Boolean).join(', ')}</p>
    </div>
    <div className="grid grid-cols-3 gap-2">
      {OPTIONS.map(({ status: option, label, icon: Icon, active }) => (
        <button
          key={option}
          type="button"
          aria-pressed={status === option}
          disabled={disabled}
          onClick={() => onChange(option)}
          className={cn(
            'flex min-h-[var(--tap-field)] items-center justify-center gap-1 rounded-lg border px-1 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
            status === option ? active : 'bg-background text-foreground'
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </button>
      ))}
    </div>
  </li>
);
