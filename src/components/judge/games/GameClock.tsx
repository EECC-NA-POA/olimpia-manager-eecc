import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Clock } from './gameDraft';
import { t, tAs } from '@/i18n/t';

/** Prorrogação curta, como é o costume */
const OVERTIME = 5;
export const getPeriodMs = ({ tempos = 0, minutos = 0 }: { tempos?: number; minutos?: number }, index: number) =>
  (index >= tempos ? Math.min(minutos, OVERTIME) : minutos) * 60_000;

export const getSpent = ({ startedAt, spent }: Clock, now = Date.now()) => spent + (startedAt === null ? 0 : now - startedAt);

/** Arredonda para cima: 0:00 só quando acabou mesmo */
export function formatLeft(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

interface GameClockProps {
  clock: Clock;
  /** Quanto dura este tempo, em milissegundos */
  length: number;
  onChange: (clock: Clock) => void;
}

/** Só para ajudar: no zero avisa e fica parado. Quem termina o tempo é o juiz. */
export function GameClock({ clock, length, onChange }: GameClockProps) {
  const [now, setNow] = useState(Date.now);
  const isRunning = clock.startedAt !== null;
  const left = length - getSpent(clock, Math.max(now, clock.startedAt ?? 0));
  const isOver = left <= 0;

  useEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [isRunning, clock.startedAt]);
  useEffect(() => { if (isRunning && isOver) navigator.vibrate?.([300, 150, 300]); }, [isRunning, isOver]);

  const toggle = () => onChange(isRunning ? { startedAt: null, spent: getSpent(clock) } : { ...clock, startedAt: Date.now() });
  return (
    <div className="flex h-14 shrink-0 items-center gap-3">
      <p role="timer" aria-label={tAs('tempo no relógio')`Falta`} className={cn('min-w-0 flex-1 whitespace-nowrap text-center font-display text-[min(3rem,15vw)] font-bold leading-none tabular-nums', isOver && 'text-red-700')}>{formatLeft(left)}</p>
      <Button type="button" variant={isRunning ? 'outline' : 'default'} className="h-14 min-w-[124px] border-2 px-2 text-base font-bold" onClick={toggle} disabled={!isRunning && isOver}>
        {isRunning ? <Pause /> : <Play />}{isRunning ? t('Parar') : clock.spent > 0 ? t('Seguir') : t('Começar')}
      </Button>
    </div>
  );
}
