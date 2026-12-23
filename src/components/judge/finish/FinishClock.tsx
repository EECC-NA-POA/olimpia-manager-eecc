import { useEffect, useState } from 'react';
import { showTime } from '@/lib/finish';

/** Separado do resto: só ele se refaz a cada segundo */
export function FinishClock({ read }: { read: () => number }) {
  const [text, setText] = useState(() => showTime(read()));
  useEffect(() => {
    const timer = setInterval(() => setText(showTime(read())), 100);
    return () => clearInterval(timer);
  }, [read]);
  return <span role="timer" className="finish-clock">{text}</span>;
}

/** Quanto falta para `until`, no mesmo relógio. Zero depois disso. */
export function useCountdown(read: () => number, until: number): number {
  const [left, setLeft] = useState(() => Math.max(0, until - read()));
  const isWaiting = left > 0;
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, until - read()));
    tick();
    if (!isWaiting) return;
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [read, until, isWaiting]);
  return left;
}
