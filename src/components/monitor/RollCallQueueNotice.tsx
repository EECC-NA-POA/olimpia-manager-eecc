import { type ReactNode, useState } from 'react';
import { CloudOff, Loader2, type LucideIcon, TriangleAlert } from 'lucide-react';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { Button } from '@/components/ui/button';
import type { RollCallQueue } from '@/hooks/useRollCallQueue';
import { canStillSend, type WaitingRollCall } from '@/lib/rollCallQueue';
import { cn } from '@/lib/utils';
import { ForgetDialog } from './ForgetDialog';
import { formatWhen } from './rollCallText';
import { bit, t, tSaved } from '@/i18n/t';

interface RollCallQueueNoticeProps {
  queue: RollCallQueue;
  eventId: string;
  isReadOnly: boolean;
  onOpen: (rollCallId: string) => void;
}

/** O que ainda não chegou ao sistema, e o que precisa da pessoa. Não aparece quando está tudo enviado. */
export function RollCallQueueNotice({ queue, eventId, isReadOnly, onOpen }: RollCallQueueNoticeProps) {
  const [forgetting, setForgetting] = useState<WaitingRollCall | null>(null);
  const { calls, isSending, problem, isStored, retry, reopen, forget } = queue;
  if (calls.length === 0) return null;

  const waiting = calls.filter(canStillSend);
  const [first] = waiting;
  const isOne = waiting.length === 1;
  const retryButton = (onClick: () => void) => (
    <Button variant="outline" className="bg-background" disabled={isSending} onClick={onClick}>
      {isSending && <Loader2 className="animate-spin" />}
      {t('Tentar de novo')}
    </Button>
  );

  return (
    <div className="mb-4 max-w-3xl space-y-3">
      {first && (
        <Card
          icon={problem ? CloudOff : Loader2}
          isSpinning={!problem}
          title={isOne && <CallName call={first} eventId={eventId} />}
          buttons={problem && retryButton(retry)}
        >
          {t`${!isOne ? t`${waiting.length} chamadas ainda não foram enviadas.` : t(first.isNew ? t('Esta chamada ainda não foi enviada.') : t('O que você mudou ainda não foi enviado.'))} ${t(!problem ? t('Enviando...') : problem === 'offline' ? t('Sem internet.') : t('O sistema não respondeu.'))} ${!isStored ? t('Este celular não deixa guardar: não feche o site.') : problem && t(isOne ? t('Está tudo guardado neste celular e sobe sozinho, com o site aberto.') : t('Estão guardadas neste celular e sobem sozinhas, com o site aberto.'))}`}
        </Card>
      )}
      {calls.filter(({ refusal }) => refusal).map(call => (
        <Card
          key={call.rollCall.id}
          icon={TriangleAlert}
          title={<CallName call={call} eventId={eventId} />}
          buttons={
            <>
              {retryButton(() => reopen(call))}
              <Button variant="ghost" className="underline" onClick={() => setForgetting(call)}>{t('Apagar deste celular')}</Button>
            </>
          }
        >
          {t`O sistema não aceitou. ${tSaved(call.refusal!)}${isReadOnly && call.eventId === eventId && bit` O evento já foi encerrado: mostre esta tela à organização.`} O que você marcou continua guardado neste celular.`}
        </Card>
      ))}
      {calls.filter(({ overruled }) => overruled).map(call => (
        <Card
          key={call.rollCall.id}
          icon={TriangleAlert}
          title={<CallName call={call} eventId={eventId} />}
          buttons={
            <>
              {call.eventId === eventId && <Button variant="outline" className="bg-background" onClick={() => onOpen(call.rollCall.id)}>{t('Ver o que mudou')}</Button>}
              <Button variant="ghost" className="underline" onClick={() => forget(call)}>{t('Entendi')}</Button>
            </>
          }
        >
          {t('Foi enviada, mas alguém já tinha mudado uma parte dela. Nessa parte, ficou o que está no sistema.')}
        </Card>
      ))}
      {forgetting && (
        <ForgetDialog call={forgetting} onConfirm={() => { forget(forgetting); setForgetting(null); }} onClose={() => setForgetting(null)} />
      )}
    </div>
  );
}

function CallName({ call: { rollCall, eventId: ofEvent }, eventId }: { call: WaitingRollCall; eventId: string }) {
  return (
    <>
      <strong className="block">{getRepresentationLabel(rollCall.representation)}</strong>
      <span className="block first-letter:uppercase">{t`${formatWhen(rollCall.start, rollCall.end)}${ofEvent !== eventId && bit`, em outro evento`}`}</span>
    </>
  );
}

interface CardProps {
  icon: LucideIcon;
  isSpinning?: boolean;
  title: ReactNode;
  buttons: ReactNode;
  children: ReactNode;
}

function Card({ icon: Icon, isSpinning, title, buttons, children }: CardProps) {
  return (
    <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
      <div className="flex gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', isSpinning && 'animate-spin')} />
        <div className="min-w-0 break-words">
          {title}
          <p>{children}</p>
        </div>
      </div>
      {buttons && <div className="mt-3 flex flex-wrap gap-2">{buttons}</div>}
    </div>
  );
}
