import { getPositionLabel, readLane, type TargetRules } from '@/lib/targets';
import type { Seat } from './useTargetLaunch';
import { t } from '@/i18n/t';

interface LetterRowProps {
  rules: TargetRules;
  seats: Seat[];
  current: number | null;
  /** Embaixo da letra: a soma, "fora", vazio */
  getText: (seat: Seat) => string;
  onPick: (seat: Seat) => void;
}

/** Quem está na linha. Com uma pessoa por alvo, os números dos alvos. */
export const LetterRow = ({ rules, seats, current, getText, onPick }: LetterRowProps) => (
  <div className="range-letters" role="group" aria-label={t('Quem está na linha')}>
    {seats.map(seat => {
      const { target, position } = readLane(seat.lane);
      const label = rules.perTarget === 1 ? String(target) : getPositionLabel(rules.venue, position);
      const isCurrent = seat.lane === current;
      const text = getText(seat);
      return (
        <button
          key={seat.lane}
          type="button"
          aria-pressed={isCurrent}
          aria-label={[label, seat.shooter?.name ?? t('sem ninguém'), text].filter(Boolean).join(', ')}
          className={seat.shooter ? '' : 'is-empty'}
          onClick={() => onPick(seat)}
        >
          <b>{label}</b>
          <span>{isCurrent && !text ? t('agora') : text}</span>
        </button>
      );
    })}
  </div>
);
