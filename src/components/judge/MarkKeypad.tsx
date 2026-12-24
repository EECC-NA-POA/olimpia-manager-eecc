import { type MouseEvent, useRef, useState } from 'react';
import { useKeys } from '@/hooks/useKeys';
import { parseField } from '@/lib/scoring';
import { formatMark, getKeypadMarks, KEY_COLUMNS } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { t, tSaved } from '@/i18n/t';

/** O dedo que treme bate duas vezes na mesma tecla. Em teclas diferentes nunca é sem querer. */
const REPEAT_MS = 300;

interface MarkKeypadProps {
  /** A pessoa e o critério da vez: o que foi digitado para outro não vale aqui */
  turn: string;
  criterion: CampoModelo;
  value: number | undefined;
  onPick: (value: number) => void;
  /** Voltou só para trocar esta nota: a tecla já vale */
  isInstant: boolean;
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused: boolean;
}

/** Cada nota em uma tecla: um toque por critério. No computador, dá para digitar a nota e apertar Enter. */
export function MarkKeypad({ turn, criterion, value, onPick, isInstant, isPaused }: MarkKeypadProps) {
  const last = useRef<{ mark: number; at: number }>();
  const [typing, setTyping] = useState({ turn, text: '', error: '' });
  const { text, error } = typing.turn === turn ? typing : { text: '', error: '' };
  const marks = getKeypadMarks(criterion)!;
  const chosen = text ? Number(text.replace(',', '.')) : value;

  const type = (next: string) => setTyping({ turn, text: next, error: '' });
  const pick = (mark: number, { timeStamp }: MouseEvent) => {
    if (last.current?.mark === mark && timeStamp - last.current.at < REPEAT_MS) return;
    last.current = { mark, at: timeStamp };
    type('');
    onPick(mark);
  };
  useKeys(key => {
    if (isPaused) return false;
    if (/^[\d.,]$/.test(key)) type(text + key.replace('.', ','));
    else if (!text) return false;
    else if (key === 'Backspace') type(text.slice(0, -1));
    else if (key === 'Enter' || key === 'Tab') {
      const parsed = parseField({ ...criterion, obrigatorio: true }, text);
      setTyping('error' in parsed ? { turn, text, error: parsed.error } : { turn, text: '', error: '' });
      if ('value' in parsed) onPick(parsed.value!.value);
    } else return false;
    return true;
  });

  return (
    <>
      <p className="mark-title" aria-live="polite">
        <strong>{tSaved(criterion.rotulo_campo)}</strong>
        {error ? <span className="text-red-700">{error}</span>
          : text ? <strong className="mark-typed">{text}</strong>
          : (criterion.metadados?.peso ?? 1) > 1 && <span>{t('vale o dobro')}</span>}
      </p>
      <div role="group" aria-label={t`Nota de ${tSaved(criterion.rotulo_campo)}`} className="mark-keys">
        {marks.map((mark, index) => (
          <button
            key={mark}
            type="button"
            data-instant={isInstant || undefined}
            aria-pressed={mark === chosen}
            className={Number.isInteger(mark) ? undefined : 'is-half'}
            style={index === marks.length - 1 ? { gridColumn: `span ${KEY_COLUMNS - index % KEY_COLUMNS}` } : undefined}
            onClick={event => pick(mark, event)}
          >
            {formatMark(mark)}
          </button>
        ))}
      </div>
    </>
  );
}
