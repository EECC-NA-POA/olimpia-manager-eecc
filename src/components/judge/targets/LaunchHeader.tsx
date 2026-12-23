import { useScoreQueue } from '@/hooks/useScoreQueue';
import { cn } from '@/lib/utils';
import { useSendStatus } from '../LastSaved';
import type { TargetLaunch } from './useTargetLaunch';

interface LaunchHeaderProps {
  launch: TargetLaunch;
  title: string;
  detail: string;
}

/** O que está aberto e se já foi enviado. Fica na tela também em celular baixo. */
export function LaunchHeader({ launch, title, detail }: LaunchHeaderProps) {
  const { waiting, refused, isStored } = useScoreQueue();
  const status = useSendStatus();
  const isWaiting = waiting.length > 0;
  return (
    <div className="leading-tight">
      <p className="-mb-1 truncate pb-1 font-display text-[22px] font-bold leading-6" aria-hidden>{title}</p>
      {/* Sem nada para dizer a linha continua ali: as teclas não podem mudar de lugar */}
      <p role="status" className="min-h-5 truncate text-sm text-gray-700 [@media(max-height:500px)]:hidden">
        {detail}{detail && (isWaiting || launch.hasSaved) && '. '}
        {(isWaiting || launch.hasSaved) && <span className={cn(isWaiting && (refused || !isStored) && 'font-semibold text-amber-800')}>{status}</span>}
      </p>
    </div>
  );
}
