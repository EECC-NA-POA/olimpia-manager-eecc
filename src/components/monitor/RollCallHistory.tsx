import { useState } from 'react';
import { format } from 'date-fns';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { RowBox } from '@/components/ui/row-box';
import { useRollCallHistory } from '@/hooks/useAttendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { FoldedSection } from '@/components/dashboard/components/FoldedSection';

interface RollCallHistoryProps {
  rollCallId: string;
  athletes: NumberedAthlete[];
}

export function RollCallHistory(props: RollCallHistoryProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <FoldedSection title="Histórico de alterações" isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
      <Changes {...props} />
    </FoldedSection>
  );
}

function Changes({ rollCallId, athletes }: RollCallHistoryProps) {
  const history = useRollCallHistory(rollCallId);
  const names = new Map(athletes.map(({ id, name }) => [id, name]));

  return (
    <QuerySection query={history} errorMessage="Não foi possível carregar o histórico">
      {changes => changes.length === 0 ? <p className="text-muted-foreground">Nenhuma alteração registrada.</p> : (
        <RowBox>
          {changes.map(change => (
            <li key={change.id} className="px-4 py-3">
              <p className="break-words">
                {change.athleteId && <strong>{names.get(change.athleteId) ?? 'Pessoa que saiu da modalidade'}: </strong>}
                {change.text}
              </p>
              <p className="text-sm text-muted-foreground">{change.authorName}, {format(new Date(change.date), "dd/MM/yyyy 'às' HH:mm")}</p>
            </li>
          ))}
        </RowBox>
      )}
    </QuerySection>
  );
}
