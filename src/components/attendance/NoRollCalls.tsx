import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { Button } from '@/components/ui/button';
import type { Representation } from '@/lib/api/attendance';
import { getRepresentationLabel } from './representation';
import { bit, t } from '@/i18n/t';

interface NoRollCallsProps {
  mine: Representation[];
  canEdit: boolean;
  onCreate: (representationId: string) => void;
}

/** Frequência do monitor antes da primeira chamada: o botão já leva a fazer uma */
export function NoRollCalls({ mine, canEdit, onCreate }: NoRollCallsProps) {
  return (
    <EmptyState
      title={t('Nenhuma chamada ainda')}
      description={t`A frequência aparece depois da ${mine.length > 0 ? bit`sua primeira chamada` : bit`primeira chamada feita pelos monitores`}.`}
      action={canEdit && mine.length > 0 && (
        <div className="flex flex-col gap-2">
          {mine.map(representation => (
            <Button
              key={representation.id}
              variant={mine.length === 1 ? 'default' : 'outline'}
              className="h-auto whitespace-normal py-3"
              onClick={() => onCreate(representation.id)}
            >
              {mine.length === 1 ? t('Fazer nova chamada') : (
                <span>
                  {t`Fazer chamada de ${getRepresentationLabel(representation)}`}
                  <span className="block font-normal text-muted-foreground">{representation.branchName}</span>
                </span>
              )}
            </Button>
          ))}
        </div>
      )}
    />
  );
}
