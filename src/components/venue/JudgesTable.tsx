import { cn } from '@/lib/utils';
import '@/styles/boards/stage.css';
import { t } from '@/i18n/t';

interface JudgeSeat {
  /** "8,88". Sem ela, a placa fica vazia. */
  mark?: string;
  /** Embaixo da placa, no lugar de "Jurado 1". Vazio, não aparece. */
  name?: string;
  /** Escolher este jurado */
  onPick?: () => void;
}

interface JudgesTableProps {
  /** De 1 a 6 */
  seats: JudgeSeat[];
  label: string;
  /** Lugares grandes, em duas fileiras quando são muitos */
  isBig?: boolean;
  className?: string;
}

/** Os jurados de costas, cada um com a sua placa. Mulher e homem, um ao lado do outro. */
export const JudgesTable = ({ seats, label, isBig, className }: JudgesTableProps) => (
  <ul aria-label={label} className={cn('judges', isBig && 'is-big', className)} data-seats={seats.length}>
    {seats.map(({ mark, name, onPick }, index) => {
      const Seat = onPick ? 'button' : 'div';
      return (
        <li key={index}>
          <Seat {...(onPick && { type: 'button' as const, onClick: onPick })} className="judge">
            <svg viewBox="0 0 60 42" aria-hidden>
              <path d="M11 44V38Q11 26 24 25V20H36V25Q49 26 49 38V44Z" className="judge-body" />
              {index % 2 === 0
                ? <><path d="M18.500 14A11.500 11.500 0 0 1 41.500 14C41.500 21 45 24 44 29Q30 35 16 29C15 24 18.500 21 18.500 14Z" className="judge-hair" /><path d="M30 5V13M24 21Q23.500 25 22 28M36 21Q36.500 25 38 28" className="judge-line" /></>
                : <><path d="M18.500 14.500h2v5h-2zM39.500 14.500h2v5h-2z" className="judge-body" /><path d="M19.500 15A10.500 11 0 0 1 40.500 15Q40.500 22 35 24H25Q19.500 22 19.500 15Z" className="judge-hair" /><path d="M25 19.500Q30 22 35 19.500" className="judge-line" /></>}
            </svg>
            <span className={cn('judge-plate', !mark && 'is-empty')}>{mark}</span>
            {name !== '' && <span className="judge-name">{name ?? <><span className={seats.length > 4 && !isBig ? 'sr-only' : ''}>{t('Jurado')} </span>{index + 1}</>}</span>}
          </Seat>
        </li>
      );
    })}
  </ul>
);
