import { Delete } from 'lucide-react';
import { useKeys } from '@/hooks/useKeys';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
// Em px: com a letra do aparelho maior, o OK embaixo continua na tela
const KEY_CLASS = 'flex h-[48px] [@media(max-height:600px)]:h-[44px] [@media(min-height:720px)]:h-[56px] items-center justify-center rounded-lg border-2 border-input bg-white text-2xl font-semibold active:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface MeasureKeypadProps {
  digits: string;
  onChange: (digits: string) => void;
  onEnter: () => void;
  /** Corrigindo, o que já estava lançado passa sem digitar de novo */
  canEnter?: boolean;
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused: boolean;
  maxDigits?: number;
  /** Placar e pontos: "0" é resposta, e a tecla 00 não serve */
  allowsZero?: boolean;
}

/** Teclado grande, sem vírgula para esquecer. No computador vale o teclado comum, e o Tab passa direto por este. */
export function MeasureKeypad({ digits, onChange, onEnter, canEnter = digits !== '', isPaused, maxDigits = 5, allowsZero = false }: MeasureKeypadProps) {
  const press = (key: string) => onChange((digits + key).replace(allowsZero ? /^0+(?=\d)/ : /^0+/, '').slice(0, maxDigits));
  const erase = () => onChange(digits.slice(0, -1));

  useKeys(key => {
    if (isPaused) return false;
    if (/^\d$/.test(key)) press(key);
    else if (key === 'Backspace') erase();
    else if (key === 'Enter' && canEnter) onEnter();
    else return false;
    return true;
  });

  return (
    <div role="group" aria-label={t('Teclado')} className="grid grid-cols-3 gap-2">
      {[...NUMBERS, ...(allowsZero ? [] : ['00']), '0'].map(key => (
        <button key={key} type="button" tabIndex={-1} className={cn(KEY_CLASS, allowsZero && key === '0' && 'col-start-2')} onClick={() => press(key)}>{key}</button>
      ))}
      <button type="button" tabIndex={-1} aria-label={t('Apagar um número')} className={KEY_CLASS} onClick={erase}>
        <Delete className="h-6 w-6" />
      </button>
    </div>
  );
}
