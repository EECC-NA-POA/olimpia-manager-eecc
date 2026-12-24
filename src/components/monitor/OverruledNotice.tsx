import { Button } from '@/components/ui/button';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import type { WaitingRollCall } from '@/lib/rollCallQueue';
import { formatWhen, STATUS_TEXT } from './rollCallText';
import { bit, t } from '@/i18n/t';

interface OverruledNoticeProps {
  call: WaitingRollCall;
  athletes: NumberedAthlete[];
  onRead: () => void;
}

/** O que esta pessoa marcou e não ficou, porque outra mudança chegou antes ao sistema */
export function OverruledNotice({ call: { rollCall, overruled }, athletes, onRead }: OverruledNoticeProps) {
  const { marks, details } = overruled!;
  const names = new Map(athletes.map(({ id, name }) => [id, name]));
  const lines = [
    ...Object.entries(marks).map(([id, status]) => t`${names.get(id) ?? bit`Pessoa que saiu da modalidade`}: ${STATUS_TEXT[status]}`),
    ...('start' in details || 'end' in details ? [t`Data: ${formatWhen(rollCall.start, rollCall.end)}`] : []),
    ...('description' in details ? [t`Descrição: ${details.description || bit`vazia`}`] : []),
    ...('notes' in details ? [t`Observação: ${details.notes || bit`vazia`}`] : []),
  ];
  return (
    <div role="status" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
      <p>{t('Esta chamada foi mudada no sistema antes de a sua subir. Ficou o que está no sistema. Você tinha marcado:')}</p>
      <ul className="list-disc space-y-1 pl-5">{lines.map(line => <li key={line} className="whitespace-pre-line break-words">{line}</li>)}</ul>
      <Button
        variant="outline"
        className="bg-background"
        // O aviso some e a lista sobe: o segundo toque marcaria a pessoa que chegou ali
        onClick={() => { ignoreSecondTap(); onRead(); }}
      >
        {t('Entendi')}
      </Button>
    </div>
  );
}
