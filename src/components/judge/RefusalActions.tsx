import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { QueueRefusal } from '@/lib/queueStore';
import { t } from '@/i18n/t';

interface RefusalActionsProps {
  /** Os pedidos parados: na equipe, um de cada atleta, com uma resposta só */
  ids: string[];
  type: QueueRefusal['type'];
  onDone?: () => void;
}

const BUTTON = 'h-auto min-h-12 whitespace-normal bg-background';

/** O que o juiz pode fazer com o que parou na fila */
export function RefusalActions({ ids, type, onDone }: RefusalActionsProps) {
  const { answer, retry, discardEntries } = useScoreQueue();
  const [isGivingUp, setIsGivingUp] = useState(false);
  const act = (action: () => void) => () => { action(); onDone?.(); };

  if (type === 'changed') return <Button variant="outline" className={BUTTON} onClick={act(() => discardEntries(ids))}>{t('Entendi')}</Button>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {type === 'asked' ? (
        <>
          <Button variant="outline" className={BUTTON} onClick={act(() => answer(ids, 'mine'))}>{t('Usar a deste celular')}</Button>
          <Button variant="outline" className={BUTTON} onClick={act(() => answer(ids, 'saved'))}>{t('Deixar a do sistema')}</Button>
        </>
      ) : (
        <>
          <Button variant="outline" className={BUTTON} onClick={act(() => { void retry(); })}>{t('Tentar de novo')}</Button>
          <Button variant="outline" className={BUTTON} onClick={() => setIsGivingUp(true)}>{t('Descartar')}</Button>
        </>
      )}
      {isGivingUp && (
        <ConfirmDialog
          title={t('Descartar o que o sistema não aceitou?')}
          description={t('Some deste celular, e não dá para recuperar. O que já foi enviado continua no sistema.')}
          confirmLabel={t('Descartar')}
          destructive
          onConfirm={act(() => { setIsGivingUp(false); discardEntries(ids); })}
          onClose={() => setIsGivingUp(false)}
        />
      )}
    </div>
  );
}
