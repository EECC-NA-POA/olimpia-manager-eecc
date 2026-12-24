import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogTitle, FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { RowBox } from '@/components/ui/row-box';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { describeOwner } from '@/lib/queueText';
import type { QueuedScore } from '@/lib/scoreQueue';
import { cn } from '@/lib/utils';
import { RefusalActions } from './RefusalActions';
import { t } from '@/i18n/t';

const getOwnerKey = ({ modalityId, athleteId, teamId }: QueuedScore) => `${modalityId}:${teamId ?? athleteId}`;

/** Tudo o que ainda não chegou ao sistema, de quem é e o que fazer. O que precisa do juiz vem primeiro. */
export function WaitingList({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { waiting, notices: { refusals }, isOffline } = useScoreQueue();

  const owners = [...new Map(waiting.map(entry => [getOwnerKey(entry), entry])).entries()].map(([key, entry]) => {
    const entries = waiting.filter(other => getOwnerKey(other) === key);
    const first = entries.map(({ id }) => refusals[id]).find(Boolean);
    const { name, modality } = describeOwner(queryClient, eventId, entry);
    return {
      key,
      name: name ?? first?.name ?? (entry.teamId === null ? t('Nome escondido') : t('Uma equipe')),
      modality: modality ?? first?.modality,
      refusal: first,
      // A equipe tem um pedido por atleta, e uma pergunta só
      refusedIds: entries.filter(({ id }) => refusals[id]?.type === first?.type).map(({ id }) => id),
    };
  }).sort((a, b) => Number(!!b.refusal) - Number(!!a.refusal));

  return (
    <Dialog open inHistory onOpenChange={isOpen => { if (!isOpen) onClose(); }}>
      <DialogContent className={cn('flex max-w-lg flex-col gap-0 overflow-hidden p-0', FULL_SCREEN_ON_PHONE, 'max-sm:p-0')}>
        <div className="space-y-1 border-b px-4 py-3 pr-14 sm:px-6">
          <DialogTitle className="font-display text-2xl leading-tight text-olimpics-green-deep">{t('Falta enviar')}</DialogTitle>
          <DialogDescription className="text-base text-foreground">{isOffline ? t('Está neste celular e sobe quando a internet voltar.') : t('O que ainda está só neste celular.')}</DialogDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
          {owners.length === 0 ? <p className="py-8 text-center">{t('Não falta enviar nada.')}</p> : (
            <RowBox label={t('O que falta enviar')}>
              {owners.map(({ key, name, modality, refusal, refusedIds }) => (
                <li key={key} className={cn('space-y-2 px-3 py-3', refusal && 'bg-amber-50 text-amber-900')}>
                  <div>
                    <p className="break-words font-semibold leading-snug">{name}</p>
                    {modality && <p className="break-words text-sm">{modality}</p>}
                  </div>
                  {refusal ? (
                    <>
                      <p className="break-words text-sm">{refusal.text}</p>
                      <RefusalActions ids={refusedIds} type={refusal.type} />
                    </>
                  ) : <p className="text-sm text-muted-foreground">{isOffline ? t('Esperando a internet') : t('Enviando')}</p>}
                </li>
              ))}
            </RowBox>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
