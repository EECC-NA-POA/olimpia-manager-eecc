import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Button } from '@/components/ui/button';
import { useRollCallHistory } from '@/hooks/useAttendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { cn } from '@/lib/utils';

interface RollCallHistoryProps {
  rollCallId: string;
  athletes: NumberedAthlete[];
}

export function RollCallHistory({ rollCallId, athletes }: RollCallHistoryProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="mt-5 space-y-3">
      <Button variant="outline" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        Histórico de alterações
        <ChevronDown className={cn('ml-2 h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
      </Button>
      {isOpen && <Changes rollCallId={rollCallId} athletes={athletes} />}
    </section>
  );
}

function Changes({ rollCallId, athletes }: RollCallHistoryProps) {
  const history = useRollCallHistory(rollCallId);
  const names = new Map(athletes.map(({ id, name }) => [id, name]));

  return (
    <QuerySection query={history} errorMessage="Não foi possível carregar o histórico">
      {changes => changes.length === 0 ? <p className="text-muted-foreground">Nenhuma alteração registrada.</p> : (
        <ul className="divide-y rounded-xl border bg-card">
          {changes.map(change => (
            <li key={change.id} className="p-3">
              <p className="break-words">
                {change.athleteId && <strong>{names.get(change.athleteId) ?? 'Pessoa que saiu da modalidade'}: </strong>}
                {change.text}
              </p>
              <p className="text-sm text-muted-foreground">{change.authorName}, {format(new Date(change.date), "dd/MM/yyyy 'às' HH:mm")}</p>
            </li>
          ))}
        </ul>
      )}
    </QuerySection>
  );
}
