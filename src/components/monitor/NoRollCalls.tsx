import { getRepresentationLabel } from '@/components/attendance/representation';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { Button } from '@/components/ui/button';
import type { Representation } from '@/lib/api/attendance';

interface NoRollCallsProps {
  mine: Representation[];
  canEdit: boolean;
  onCreate: (representationId: string) => void;
}

/** Frequência antes da primeira chamada: o botão já leva a fazer uma */
export function NoRollCalls({ mine, canEdit, onCreate }: NoRollCallsProps) {
  return (
    <EmptyState
      title="Nenhuma chamada ainda"
      description="A frequência aparece depois da sua primeira chamada."
      action={canEdit && (
        <div className="flex flex-col gap-2">
          {mine.map(representation => (
            <Button
              key={representation.id}
              variant={mine.length === 1 ? 'default' : 'outline'}
              className="h-auto whitespace-normal py-3"
              onClick={() => onCreate(representation.id)}
            >
              {mine.length === 1 ? 'Fazer nova chamada' : `Fazer chamada de ${getRepresentationLabel(representation)}`}
            </Button>
          ))}
        </div>
      )}
    />
  );
}
