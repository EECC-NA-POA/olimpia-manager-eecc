import { useLayoutEffect, useRef } from 'react';
import { t } from '@/i18n/t';

export interface TapRow {
  key: string;
  name: string;
  /** "0,2 s depois" */
  hint?: string;
  time: string;
  onPick: () => void;
}

/** Os tempos do primeiro ao último. Abre no fim, onde a dúvida acabou de acontecer. */
export function TapList({ label, rows }: { label: string; rows: TapRow[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => { ref.current!.scrollTop = ref.current!.scrollHeight; }, []);
  return (
    <ol ref={ref} aria-label={label} className="min-h-0 flex-1 divide-y overflow-y-auto rounded-xl border bg-card">
      {rows.map(({ key, name, hint, time, onPick }, index) => (
        <li key={key}>
          <button
            type="button"
            onClick={onPick}
            className="flex min-h-14 w-full items-center gap-2 px-3 py-1 text-left active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="w-10 shrink-0 font-display text-2xl font-bold">{t`${index + 1}º`}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-semibold">{name}</span>
              {hint && <span className="block text-sm">{hint}</span>}
            </span>
            <strong className="shrink-0 font-display text-2xl">{time}</strong>
          </button>
        </li>
      ))}
    </ol>
  );
}
