import { useEffect, useRef } from 'react';
import { BarVenue } from '@/components/venue/BarVenue';
import { formatBar, formatShortBar, getCarried, getHeightMarks, isCleared, listColumns, listJumps, SKIPPED, STOPPED } from '@/lib/heights';
import { getHeightKey } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { HeightVenue } from '@/lib/venues';
import type { MarkEntry } from './useMarks';
import { bit, t } from '@/i18n/t';

const describe = (text: string) =>
  isCleared(text) ? t`passou na ${text.length}ª` : text === SKIPPED ? t('não tentou') : text === STOPPED ? t('parou') : t('não passou');

interface HeightSheetProps {
  entry: MarkEntry;
  place: HeightVenue;
  color: number;
  /** A coluna em jogo. Nula enquanto ninguém toca em uma altura para corrigir. */
  bar: number | null;
  /** A próxima da linha. Nula quando a linha acabou. */
  next: number | null;
  onChooseBar: (bar: number) => void;
  /** Tocar na placa: a barra estava em outra altura */
  onChangeBar: () => void;
  onAnswer: (text: string) => void;
}

/** Uma linha da folha: a pessoa inteira, uma altura de cada vez */
export function HeightSheet({ entry: { values, person }, place, color, bar, next, onChooseBar, onChangeBar, onAnswer }: HeightSheetProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => { rowRef.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [bar, person.id]);

  const getText = (column: number) => values[getHeightKey(column)]?.text;
  const marks = getHeightMarks(values).map(mark => mark.bar);
  const columns = [...new Set([...marks, ...[bar, next].filter(value => value !== null)])].sort((a, b) => a - b);
  const saved = bar !== null && getText(bar);
  const jumps = bar === null ? [] : listJumps(getCarried(values, bar));
  const clears = jumps.filter(isCleared).length;

  return (
    <>
      <div ref={rowRef} role="group" aria-label={t('Alturas')} className="flex shrink-0 gap-1.5 overflow-x-auto">
        {columns.map(column => (
          <button
            key={column}
            type="button"
            aria-pressed={column === bar}
            aria-label={t`${formatBar(column)}: ${getText(column) ? describe(getText(column)) : column === bar ? bit`agora` : bit`sem marca`}`}
            onClick={() => onChooseBar(column)}
            className={cn('h-12 min-w-16 shrink-0 rounded-lg border-2 px-1 leading-tight', column === bar ? 'border-primary bg-primary/10' : 'border-input bg-white')}
          >
            <span className="block text-sm">{formatShortBar(column)}</span>
            <span className="block font-bold">{getText(column) === STOPPED ? t('parou') : getText(column) ?? (column === bar ? t('agora') : '...')}</span>
          </button>
        ))}
      </div>
      <div className="field-slot">
        <BarVenue place={place} bar={bar ?? listColumns([values]).at(-1) ?? 0} isWoman={person.isWoman} color={color} onPickBar={bar === null || saved ? undefined : onChangeBar} />
      </div>
      {bar === null ? (
        <p className="flex h-[136px] shrink-0 items-center justify-center text-balance text-center text-lg">{t`${next === null && bit`A linha acabou. `}Para corrigir, toque em uma altura.`}</p>
      ) : (
        <div role="group" aria-label={t`Em ${formatBar(bar)}`} className="grid shrink-0 grid-cols-6 gap-2">
          {jumps.map((text, index) => (
            <button
              key={text}
              type="button"
              aria-pressed={saved === text}
              onClick={() => onAnswer(text)}
              className={cn(
                'h-16 rounded-lg border-2 leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                index < clears ? ['col-span-6', 'col-span-3', 'col-span-2'][clears - 1] : 'col-span-3',
                isCleared(text) ? 'border-primary bg-primary text-primary-foreground' : text === SKIPPED ? 'border-input bg-white' : 'border-red-700 bg-white text-red-700',
                saved === text && 'ring-2 ring-ring ring-offset-2',
              )}
            >
              <span className="block font-display text-2xl font-bold leading-6">{text}</span>
              <span className="block text-xs min-[360px]:text-sm">{describe(text)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
