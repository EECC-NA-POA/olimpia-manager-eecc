import { useState } from 'react';
import { FoldedSection } from '@/components/dashboard/components/FoldedSection';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { RowBox } from '@/components/ui/row-box';
import { useRollCallHistory } from '@/hooks/useAttendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { showDate } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

interface RollCallHistoryProps {
  rollCallId: string;
  athletes: NumberedAthlete[];
}

export function RollCallHistory(props: RollCallHistoryProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <FoldedSection title={t('Histórico de alterações')} isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
      <Changes {...props} />
    </FoldedSection>
  );
}

function Changes({ rollCallId, athletes }: RollCallHistoryProps) {
  const history = useRollCallHistory(rollCallId);
  const names = new Map(athletes.map(({ id, name }) => [id, name]));

  return (
    <QuerySection query={history} errorMessage={t('Não foi possível carregar o histórico')}>
      {changes => changes.length === 0 ? <p className="text-muted-foreground">{t('Nenhuma alteração registrada.')}</p> : (
        <RowBox>
          {changes.map(change => (
            <li key={change.id} className="px-4 py-3">
              <p className="break-words">
                {change.athleteId && <strong>{t`${names.get(change.athleteId) ?? bit`Pessoa que saiu da modalidade`}:`} </strong>}
                {change.text}
              </p>
              <p className="text-sm text-muted-foreground">{change.authorName}, {showDate(new Date(change.date), t("dd/MM/yyyy 'às' HH:mm"))}</p>
            </li>
          ))}
        </RowBox>
      )}
    </QuerySection>
  );
}
