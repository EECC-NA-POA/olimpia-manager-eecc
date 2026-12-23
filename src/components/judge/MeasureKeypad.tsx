import { useEffect } from 'react';
import { Delete } from 'lucide-react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];
const MAX_DIGITS = 5;
const KEY_CLASS = 'flex h-12 [@media(max-height:600px)]:h-11 items-center justify-center rounded-lg border-2 border-input bg-white text-2xl font-semibold active:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const press = (digits: string, key: string) => (digits + key).replace(/^0+/, '').slice(0, MAX_DIGITS);

interface MeasureKeypadProps {
  digits: string;
  onChange: (digits: string) => void;
  onEnter: () => void;
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused: boolean;
}

/** Teclado grande, sem vírgula para esquecer. No computador, o teclado comum também funciona. */
export function MeasureKeypad({ digits, onChange, onEnter, isPaused }: MeasureKeypadProps) {
  useEffect(() => {
    if (isPaused) return;
    const handleKey = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) onChange(press(digits, event.key));
      else if (event.key === 'Backspace') onChange(digits.slice(0, -1));
      else if (event.key === 'Enter' && digits) onEnter();
      else return;
      // Senão o Enter apertaria também o botão que está com o foco
      event.preventDefault();
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  });

  return (
    <div role="group" aria-label="Teclado" className="grid grid-cols-3 gap-2">
      {KEYS.map(key => (
        <button key={key} type="button" className={KEY_CLASS} onClick={() => onChange(press(digits, key))}>{key}</button>
      ))}
      <button type="button" aria-label="Apagar um número" className={KEY_CLASS} onClick={() => onChange(digits.slice(0, -1))}>
        <Delete className="h-6 w-6" />
      </button>
    </div>
  );
}
