import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Stepper } from '@/components/ui/stepper';
import { CourtGround, CourtPlayers } from '@/components/venue/CourtBoard';
import { SUITS } from '@/components/venue/courts';
import { getGameVerb } from '@/lib/gameText';
import { getMaxCourts, hasLittleRest } from '@/lib/games';
import { countNoun } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { bit, t } from '@/i18n/t';

interface CourtsPickerProps {
  rules: GameRules;
  /** Quantos competem */
  count: number;
  isTeam: boolean;
  courts: number;
  /** Só mulheres ou só homens. Sem isso, os dois. */
  isWoman?: boolean;
  onChange: (courts: number) => void;
  className?: string;
  /** Embaixo dos botões */
  children?: ReactNode;
}

/** "Quantas mesas ao mesmo tempo?" */
export const askCourts = ({ sport: { place } }: GameRules) => t`${place.isMasculine ? bit`Quantos` : bit`Quantas`} ${place.many} ao mesmo tempo?`;

/** Uma quadra, mesa ou tatame no desenho para cada um que existe de verdade */
export function CourtsPicker({ rules, count, isTeam, courts, isWoman, onChange, className, children }: CourtsPickerProps) {
  const { venue, sport: { place } } = rules;
  const people = isTeam ? undefined : 1;
  const columns = Math.ceil(Math.sqrt(courts));
  const suits = SUITS[venue];
  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex h-[12.25rem] items-center">
        <ul className="mx-auto flex w-full max-w-[22rem] flex-wrap justify-center gap-2" aria-hidden>
          {Array.from({ length: courts }, (_, index) => (
            <li key={index} className="games-place" style={{ width: `calc(${100 / columns}% - 8px)` }}>
              <CourtGround venue={venue} />
              <span className="absolute inset-y-0 left-0 w-1/2"><CourtPlayers venue={venue} people={people} isWoman={isWoman} color={suits?.[0] ?? index * 2} /></span>
              <span className="absolute inset-y-0 right-0 w-1/2"><CourtPlayers venue={venue} isRight people={people} isWoman={isWoman} color={suits?.[1] ?? index * 2 + 1} /></span>
              <span className="games-place-number">{index + 1}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-4">
        <Stepper label={askCourts(rules)} unit={courts === 1 ? place.one : place.many} min={1} max={getMaxCourts(rules, count)} value={courts} onChange={onChange} />
        {hasLittleRest(rules, count, courts) && (
          <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
            {t`Quase sem descanso: com ${countNoun(courts, place)}, muita gente ${getGameVerb(rules).does} duas vezes seguidas.`}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
