import { Badge } from '@/components/ui/badge';
import type { CancelledEnrollment } from '@/hooks/useCancelledEnrollments';
import { getModalityStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';

export function CancelledEnrollmentsList({ enrollments }: { enrollments: CancelledEnrollment[] }) {
  return (
    <ul className="space-y-3">
      {enrollments.map(({ id, nome_atleta, modalidade_nome, filial, status, justificativa }) => {
        const { label, className } = getModalityStatusDisplay(status);
        return (
          <li key={id} className="space-y-1 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{nome_atleta}</p>
              <Badge variant="outline" className={cn('border-transparent', className)}>{label}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{modalidade_nome} · {filial}</p>
            <p className="break-words text-sm">
              <span className="font-medium">Motivo: </span>
              {justificativa || 'não informado'}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
