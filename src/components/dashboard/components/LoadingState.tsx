import { WifiOff } from 'lucide-react';
import { LoadingImage } from '@/components/ui/loading-image';
import { useIsOnline } from '@/hooks/useIsOnline';
import { t } from '@/i18n/t';

export function LoadingState({ text }: { text?: string }) {
  // Sem internet a consulta fica parada, sem acusar erro, e continua sozinha quando ela volta
  const isOnline = useIsOnline();

  return (
    <div role="status" className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-4 text-center">
      {isOnline ? <LoadingImage text={text} /> : (
        <>
          <WifiOff className="h-12 w-12 text-amber-500" aria-hidden />
          <p className="max-w-sm text-lg font-medium">{t('Você está sem internet. Quando ela voltar, esta tela abre sozinha.')}</p>
        </>
      )}
    </div>
  );
}
