import { Check, Clock } from 'lucide-react';
import { useSingleTap } from '@/hooks/useSingleTap';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { cn } from '@/lib/utils';

export const hasCome = (status: AttendanceStatus | undefined) => status === 'presente' || status === 'atrasado';

const STATUS_TEXT: Record<AttendanceStatus, string> = { presente: 'Veio', atrasado: 'Atrasado', ausente: 'Faltou' };
const PERSON_CLASS = 'grid min-h-[3.75rem] min-w-0 flex-1 grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 self-stretch py-2 pl-3 pr-2 text-left';

interface AttendanceRowProps {
  athlete: NumberedAthlete;
  status: AttendanceStatus | undefined;
  disabled: boolean;
  /** Sem isto, a linha só mostra */
  onChange?: (status: AttendanceStatus) => void;
}

/** Um toque na linha marca quem veio. "Atrasado" só aparece em quem veio, com o lugar sempre guardado para a linha não mudar de altura. */
export function AttendanceRow({ athlete, status, disabled, onChange }: AttendanceRowProps) {
  const isHere = hasCome(status);
  const isLate = status === 'atrasado';
  // O segundo toque de um toque duplo desfaria a marca
  const tapPerson = useSingleTap();
  const tapLate = useSingleTap();
  const person = (
    <>
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-full border-2',
          isHere ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background'
        )}
      >
        {isHere && <Check className="h-5 w-5" />}
      </span>
      <span className="min-w-0">
        <span className="block break-words font-semibold leading-snug">{athlete.name}</span>
        {athlete.number && <span className="block text-sm leading-snug text-muted-foreground">Nº {athlete.number}</span>}
      </span>
    </>
  );

  return (
    <li>
      <div className={cn('flex h-full items-center', isHere && 'bg-primary/10')}>
        {onChange ? (
          <>
            <button
              type="button"
              aria-pressed={isHere}
              disabled={disabled}
              onClick={() => tapPerson(() => onChange(isHere ? 'ausente' : 'presente'))}
              className={cn(PERSON_CLASS, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring')}
            >
              {person}
            </button>
            <button
              type="button"
              aria-pressed={isLate}
              aria-label={`${athlete.name}: atrasado`}
              disabled={disabled}
              onClick={() => tapLate(() => onChange(isLate ? 'presente' : 'atrasado'))}
              className={cn(
                'mr-2 flex h-12 w-[4.75rem] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border text-sm font-semibold leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isLate ? 'border-olimpics-orange-primary bg-olimpics-orange-primary text-foreground' : 'bg-card',
                !isHere && 'invisible'
              )}
            >
              <Clock className="h-4 w-4" />
              Atrasado
            </button>
          </>
        ) : (
          <>
            <div className={PERSON_CLASS}>{person}</div>
            <span className="shrink-0 pr-3 text-sm font-semibold">{status ? STATUS_TEXT[status] : 'Sem marcar'}</span>
          </>
        )}
      </div>
    </li>
  );
}
