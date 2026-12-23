import { Timer } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { findRunningFinish } from '@/lib/finishDraft';

/** O juiz voltou para a lista com uma prova na rua: o caminho de volta para ela */
export function FinishNotice({ judgeId, modalities }: { judgeId: string; modalities: EventModality[] }) {
  const [, setParams] = useSearchParams();
  const running = findRunningFinish(judgeId);
  const modality = modalities.find(({ id }) => id === running?.modalityId);
  if (!modality) return null;
  return (
    <div className="mb-6 space-y-3 rounded-xl bg-amber-50 p-3 text-amber-950 ring-2 ring-olimpics-orange-primary sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
      <div>
        <p className="flex items-center gap-2 font-display text-2xl font-bold leading-none"><Timer aria-hidden className="h-6 w-6 shrink-0" />A chegada está aberta</p>
        <p className="mt-1 break-words">{getModalityLabel(modality)}</p>
      </div>
      <Button className="h-14 w-full text-lg font-bold sm:w-auto" onClick={() => setParams({ modalidade: String(modality.id), lancar: running!.mode })}>Continuar</Button>
    </div>
  );
}
