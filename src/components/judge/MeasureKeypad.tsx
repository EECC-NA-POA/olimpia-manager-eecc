import { useEffect } from 'react';
import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';

const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const KEY_CLASS = 'flex h-12 [@media(max-height:600px)]:h-11 [@media(min-height:720px)]:h-14 items-center justify-center rounded-lg border-2 border-input bg-white text-2xl font-semibold active:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface MeasureKeypadProps {
  digits: string;
  onChange: (digits: string) => void;
  onEnter: () => void;
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused: boolean;
  maxDigits?: number;
  /** Placar e pontos: "0" é resposta, e a tecla 00 não serve */
  allowsZero?: boolean;
}

/** Teclado grande, sem vírgula para esquecer. No computador, o teclado comum também funciona. */
export function MeasureKeypad({ digits, onChange, onEnter, isPaused, maxDigits = 5, allowsZero = false }: MeasureKeypadProps) {
  const press = (key: string) => onChange((digits + key).replace(allowsZero ? /^0+(?=\d)/ : /^0+/, '').slice(0, maxDigits));
  const erase = () => onChange(digits.slice(0, -1));

  useEffect(() => {
    if (isPaused) return;
    const handleKey = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') erase();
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
      {[...NUMBERS, ...(allowsZero ? [] : ['00']), '0'].map(key => (
        <button key={key} type="button" className={cn(KEY_CLASS, allowsZero && key === '0' && 'col-start-2')} onClick={() => press(key)}>{key}</button>
      ))}
      <button type="button" aria-label="Apagar um número" className={KEY_CLASS} onClick={erase}>
        <Delete className="h-6 w-6" />
      </button>
    </div>
  );
}
