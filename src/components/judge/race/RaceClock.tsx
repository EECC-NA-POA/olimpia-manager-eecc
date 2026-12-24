import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FlipTime } from '@/components/venue/FlipTime';
import { getElapsed, type HeatDraft, type Instant } from '@/lib/race';
import { describeTime } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { InstantButton } from '../InstantButton';
import { t } from '@/i18n/t';

/** Logo depois da largada ninguém chega: é o dedo que bateu duas vezes */
export const LOCK_MS = 3000;

type Timer = Pick<HeatDraft, 'start' | 'hasLeft'>;
const readClock = ({ start, hasLeft }: Timer) => getElapsed(start!, { mono: performance.now(), wall: Date.now() }, hasLeft);

/** Separado do resto: só ele se refaz dez vezes por segundo */
function RunningTime({ start, hasLeft }: Timer) {
  const [tenths, setTenths] = useState(0);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      setTenths(Math.max(0, Math.floor(readClock({ start, hasLeft }) / 100)));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [start, hasLeft]);
  return <FlipTime text={describeTime(tenths * 100, 1)} isRunning isBig />;
}

interface ArrivedButtonProps extends Timer {
  onArrive: (at: Instant) => void;
  autoFocus?: boolean;
  className?: string;
}

/** Sempre embaixo enquanto o relógio corre, até com uma pergunta na tela */
export function ArrivedButton({ start, hasLeft, onArrive, autoFocus, className }: ArrivedButtonProps) {
  const [isLocked, setIsLocked] = useState(() => readClock({ start, hasLeft }) < LOCK_MS);
  useEffect(() => {
    if (!isLocked) return;
    const timer = setTimeout(() => setIsLocked(false), LOCK_MS - readClock({ start, hasLeft }));
    return () => clearTimeout(timer);
  }, [isLocked, start, hasLeft]);
  return (
    <InstantButton
      data-instant
      autoFocus={autoFocus}
      aria-disabled={isLocked}
      onTouch={onArrive}
      className={cn('min-h-16 shrink-0 bg-olimpics-orange-primary text-4xl text-foreground active:brightness-90', isLocked && 'opacity-50', className)}
    >
      {t('Chegou')}
    </InstantButton>
  );
}

interface RaceClockProps extends ArrivedButtonProps {
  title: string;
  /** Um botão só, longe do CHEGOU */
  action: string;
  onAction: () => void;
}

/** O relógio e o CHEGOU. Só sai daqui com um toque no botão de cima. */
export function RaceClock({ title, action, onAction, ...timer }: RaceClockProps) {
  return (
    <>
      <Button variant="outline" className="h-14 shrink-0 text-lg" onClick={onAction}>{action}</Button>
      <div className="flex shrink-0 flex-col items-center gap-x-6 gap-y-2 pb-3 pt-1 [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:justify-center">
        <p role="status" className="max-w-full truncate font-display text-4xl font-bold leading-tight">{title}</p>
        <RunningTime start={timer.start} hasLeft={timer.hasLeft} />
      </div>
      {/* No computador, a barra de espaço já conta a chegada */}
      <ArrivedButton {...timer} autoFocus className="min-h-40 flex-1 text-6xl [@media(max-height:480px)]:min-h-24" />
    </>
  );
}
