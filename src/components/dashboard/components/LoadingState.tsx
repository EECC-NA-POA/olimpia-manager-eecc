import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { LoadingImage } from '@/components/ui/loading-image';

export function LoadingState({ text }: { text?: string }) {
  // Sem internet a consulta fica parada, sem acusar erro, e continua sozinha quando ela volta
  const isOnline = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());

  return (
    <div role="status" className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-4 text-center">
      {isOnline ? <LoadingImage text={text} /> : (
        <>
          <WifiOff className="h-12 w-12 text-amber-500" aria-hidden />
          <p className="max-w-sm text-lg font-medium">Você está sem internet. Quando ela voltar, esta tela abre sozinha.</p>
        </>
      )}
    </div>
  );
}
