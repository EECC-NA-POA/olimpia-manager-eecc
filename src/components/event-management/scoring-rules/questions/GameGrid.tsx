import { useState } from 'react';
import { ChoiceGrid } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import { isSport, SPORTS } from '@/lib/sports';
import type { Venue } from '@/lib/venues';

const isRacketOrFight = (venue: Venue | 'other' | null) => isSport(venue) && SPORTS[venue].family !== 'court';

interface GameGridProps {
  options: { venue: Venue; label: string }[];
  venue: Venue | 'other' | null;
  /** Nulo é um jogo que não está na lista */
  onPick: (venue: Venue | null) => void;
}

/** São muitos: os de quadra aparecem primeiro, e raquete e luta abrem os seus */
export function GameGrid({ options, venue, onPick }: GameGridProps) {
  const [showsRackets, setShowsRackets] = useState(isRacketOrFight(venue));
  return (
    <ChoiceGrid<Venue | 'switch' | 'other'>
      isDense
      label="Jogo"
      value={venue}
      choices={[
        ...options
          .filter(option => isRacketOrFight(option.venue) === showsRackets)
          .map(option => ({ value: option.venue, label: option.label, art: <VenueMini venue={option.venue} isWide className="h-14 w-full rounded-none" /> })),
        showsRackets ? { value: 'switch', label: 'Ver os de quadra' } : {
          value: 'switch',
          label: 'Raquete ou luta',
          art: <span className="flex">{(['table', 'judo'] as const).map(half => <VenueMini key={half} venue={half} isWide className="h-14 w-1/2 rounded-none" />)}</span>,
        },
        { value: 'other', label: 'Outro' },
      ]}
      onPick={value => value === 'switch' ? setShowsRackets(!showsRackets) : onPick(value === 'other' ? null : value)}
    />
  );
}
