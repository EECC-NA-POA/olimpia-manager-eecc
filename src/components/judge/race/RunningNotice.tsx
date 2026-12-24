import { Timer } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { findRunning } from '@/lib/heatDraft';
import { t } from '@/i18n/t';

interface RunningNoticeProps {
  eventId: string;
  judgeId: string;
  modalities: EventModality[];
}

/** O juiz voltou para a lista com um cronômetro correndo: o caminho de volta para ele */
export function RunningNotice({ eventId, judgeId, modalities }: RunningNoticeProps) {
  const [, setParams] = useSearchParams();
  const running = findRunning(judgeId, eventId);
  const modality = modalities.find(({ id }) => id === running?.modalityId);
  if (!modality) return null;
  const goBack = () => {
    const heat = { modalidade: String(modality.id), bateria: String(running!.heat) };
    // Uma tela por vez, como quem abriu pela lista: sair do cronômetro leva à bateria, e dela à lista
    setParams(heat, { state: { fromList: true } });
    setParams({ ...heat, lancar: 'cronometro' }, { state: { fromList: true } });
  };
  return (
    <div className="mb-6 space-y-3 rounded-xl bg-amber-50 p-3 text-amber-950 ring-2 ring-olimpics-orange-primary sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
      <div>
        <p className="flex items-center gap-2 font-display text-2xl font-bold leading-none"><Timer aria-hidden className="h-6 w-6 shrink-0" />{t('O relógio está correndo')}</p>
        <p className="mt-1 break-words">{getModalityLabel(modality)}</p>
      </div>
      <Button className="h-auto min-h-14 w-full whitespace-normal text-lg font-bold leading-tight sm:w-auto" onClick={goBack}>
        {t('Voltar ao cronômetro')}
      </Button>
    </div>
  );
}
