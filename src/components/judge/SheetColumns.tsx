import { type ReactNode, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { KeyHints } from './KeyHints';
import type { PickablePerson } from './PersonPicker';
import { t } from '@/i18n/t';

interface SheetColumnsProps {
  /** Acima da folha: a última marca ou um aviso */
  slot: ReactNode;
  people: PickablePerson[];
  currentId: string;
  onPick: (id: string) => void;
  isPaused: boolean;
  /** Quem é chamado agora */
  children: ReactNode;
}

/** No computador, a folha inteira fica ao lado de quem é chamado. No celular as partes seguem uma embaixo da outra, sem ela. */
export function SheetColumns({ slot, people, currentId, onPick, isPaused, children }: SheetColumnsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { listRef.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }, [currentId]);
  const move = (key: string) => {
    const index = people.findIndex(({ id }) => id === currentId) + (key === '↑' ? -1 : 1);
    if (people[index]) onPick(people[index].id);
  };

  return (
    <div className="contents lg:grid lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] lg:gap-6">
      <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-2">
        {slot}
        <div className="relative hidden flex-1 lg:block">
          <div ref={listRef} role="group" aria-label={t('Folha')} className="absolute inset-0 overflow-y-auto rounded-lg border bg-white">
            {people.map(({ id, label, hint }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === currentId}
                onClick={() => onPick(id)}
                className={cn('flex min-h-14 w-full flex-col justify-center border-b px-3 py-1.5 text-left last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', id === currentId ? 'bg-primary/10' : 'hover:bg-muted')}
              >
                <span className="w-full truncate font-semibold">{label}</span>
                {hint && <span className="w-full truncate text-sm text-gray-700">{hint}</span>}
              </button>
            ))}
          </div>
        </div>
        <KeyHints isPaused={isPaused} hints={[{ keys: ['↑', '↓'], label: t('muda de pessoa'), onPress: move }]} />
      </div>
      <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-2">{children}</div>
    </div>
  );
}
