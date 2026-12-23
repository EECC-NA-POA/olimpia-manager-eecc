import { AlertTriangle } from 'lucide-react';
import { Stepper } from '@/components/ui/stepper';
import { CourtGround, CourtPlayers } from '@/components/venue/CourtBoard';
import { SUITS } from '@/components/venue/courts';
import { getMaxCourts, hasLittleRest } from '@/lib/games';
import { countNoun } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';

interface CourtsPickerProps {
  rules: GameRules;
  /** Quantos competem */
  count: number;
  courts: number;
  onChange: (courts: number) => void;
}

/** "Quantas mesas ao mesmo tempo?" */
export const askCourts = ({ sport: { place } }: GameRules) => `Quant${place.isMasculine ? 'os' : 'as'} ${place.many} ao mesmo tempo?`;

/** Uma quadra, mesa ou tatame no desenho para cada um que existe de verdade */
export function CourtsPicker({ rules, count, courts, onChange }: CourtsPickerProps) {
  const { venue, sport: { place } } = rules;
  const columns = Math.ceil(Math.sqrt(courts + (courts > 2 ? 1 : 0)));
  const suits = SUITS[venue];
  return (
    <>
      <div className="flex h-60 items-center">
        <ul className="mx-auto grid w-full gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxWidth: `${Math.min(100, 72 + columns * 14)}%` }} aria-hidden>
          {Array.from({ length: courts }, (_, index) => (
            <li key={index} className="games-place">
              <CourtGround venue={venue} />
              <span className="absolute inset-y-0 left-0 w-1/2"><CourtPlayers venue={venue} color={suits?.[0] ?? index * 2} /></span>
              <span className="absolute inset-y-0 right-0 w-1/2"><CourtPlayers venue={venue} isRight color={suits?.[1] ?? index * 2 + 1} /></span>
              <span className="games-place-number">{index + 1}</span>
            </li>
          ))}
        </ul>
      </div>
      <Stepper label={askCourts(rules)} unit={courts === 1 ? place.one : place.many} min={1} max={getMaxCourts(rules, count)} value={courts} onChange={onChange} />
      {hasLittleRest(rules, count, courts) && (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
          Quase sem descanso: com {countNoun(courts, place)}, muita gente joga duas vezes seguidas.
        </p>
      )}
    </>
  );
}
