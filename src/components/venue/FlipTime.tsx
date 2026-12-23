import { cn } from '@/lib/utils';
import '@/styles/board.css';

interface FlipTimeProps {
  /** "12,4 s" ou "1:02,45" */
  text: string;
  /** O relógio andando: a parte depois da vírgula troca depressa demais para virar */
  isRunning?: boolean;
  /** Para ler com o celular na mão, à beira da pista */
  isBig?: boolean;
}

/** O tempo em um placar de virar: só vira o número que mudou */
export function FlipTime({ text, isRunning, isBig }: FlipTimeProps) {
  const signs = [...text.replace(' ', '')];
  return (
    <span className={cn('board-flip relative', isBig && 'is-big')}>
      <span className="sr-only">{text}</span>
      {signs.map((sign, index) => (
        // Contado do fim: de 9,9 para 10,0 os números de trás continuam no lugar
        <span
          key={`${signs.length - index}${sign}`}
          aria-hidden
          className={/\d/.test(sign) ? cn('board-digit', isRunning && signs.slice(0, index).includes(',') && 'is-fast') : 'board-sign'}
        >
          {sign}
        </span>
      ))}
    </span>
  );
}
