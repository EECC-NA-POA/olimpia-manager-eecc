import { CheckCircle2, CloudOff, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Race } from '@/hooks/useRace';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface HeatSavedProps {
  race: Race;
  /** O que ainda falta, como a equipe sem atletas */
  note?: string;
  /** "Ir para a bateria 3". Vazio na última. */
  next?: string;
  onNext: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

/** Depois de enviar: em que pé está o envio e para onde ir */
export function HeatSaved({ race, note, next, onNext, onConfirm, onClose }: HeatSavedProps) {
  const { waiting, isOffline, isStored } = useScoreQueue();
  const refusal = waiting.map(({ athleteId }) => race.getRefusal(athleteId)).find(Boolean);
  const isSent = waiting.every(({ modalityId }) => modalityId !== race.modality.id);
  const [Icon, status] = !isStored ? [TriangleAlert, t('Este celular não deixa guardar. Não feche esta página até os tempos subirem.')]
    : refusal ? [TriangleAlert, refusal.type === 'refused' ? t`O sistema não aceitou um dos tempos. ${refusal.text}` : refusal.text]
    : isOffline ? [CloudOff, t('Sem internet. Os tempos estão guardados neste celular e sobem sozinhos quando ela voltar. Pode continuar, sem fechar esta página.')]
    : [CheckCircle2, isSent ? t('O atleta já vê o tempo, com aviso de que falta conferir.') : t('Enviando...')];

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto py-6 text-center">
        <Icon aria-hidden className={cn('h-24 w-24 shrink-0', Icon === CheckCircle2 ? 'text-primary' : 'text-olimpics-orange-strong')} strokeWidth={1.75} />
        <p role="status" className="min-h-20 max-w-xs text-lg leading-snug">{status}</p>
        {note && <p className="max-w-sm rounded-lg bg-amber-50 p-3 text-left text-amber-900">{note}</p>}
      </div>
      <div className="grid shrink-0 gap-2">
        {next && <Button className="h-auto min-h-16 whitespace-normal text-xl font-bold leading-tight" onClick={onNext}>{next}</Button>}
        {!next && (isSent || isOffline) && !refusal && <Button className="h-auto min-h-16 whitespace-normal text-xl font-bold leading-tight" onClick={onConfirm}>{t('Conferir resultados')}</Button>}
        <Button variant="outline" className="h-auto min-h-14 whitespace-normal text-base" onClick={onClose}>{t('Voltar para as baterias')}</Button>
      </div>
    </>
  );
}
