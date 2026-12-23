import { CheckCircle2, CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Race } from '@/hooks/useRace';
import { useScoreQueue } from '@/hooks/useScoreQueue';

interface HeatSavedProps {
  race: Race;
  /** O que ainda falta, como a equipe sem atletas */
  note?: string;
  /** "bateria 3". Vazio na última. */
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
  const [Icon, status] = !isStored ? [TriangleAlert, 'Este celular não deixa guardar. Não feche esta página até os tempos subirem.']
    : refusal ? [TriangleAlert, `O sistema não aceitou um dos tempos. ${refusal}`]
    : isOffline ? [CloudOff, 'Sem internet. Os tempos estão neste celular e sobem sozinhos quando ela voltar. Não saia desta tela.']
    : isSent ? [CheckCircle2, 'O atleta já vê o tempo, com aviso de que falta conferir.']
    : [Loader2, 'Enviando...'];

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto py-6 text-center">
        <CheckCircle2 aria-hidden className="h-24 w-24 shrink-0 text-primary" strokeWidth={1.75} />
        <div role="status" className="flex min-h-20 max-w-sm items-start justify-center gap-2 text-lg leading-snug">
          <Icon aria-hidden className={Icon === Loader2 ? 'mt-0.5 h-6 w-6 shrink-0 animate-spin' : 'mt-0.5 h-6 w-6 shrink-0'} />
          <p>{status}</p>
        </div>
        {note && <p className="max-w-sm rounded-lg bg-amber-50 p-3 text-left text-amber-900">{note}</p>}
      </div>
      <div className="grid shrink-0 gap-2">
        {next && <Button className="h-16 text-xl font-bold" onClick={onNext}>Ir para a {next}</Button>}
        {!next && isSent && <Button className="h-16 text-xl font-bold" onClick={onConfirm}>Conferir resultados</Button>}
        <Button variant="outline" className="h-14 text-base" onClick={onClose}>Voltar para as baterias</Button>
      </div>
    </>
  );
}
