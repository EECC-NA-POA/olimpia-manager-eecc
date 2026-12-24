import { useState } from 'react';
import { ChoiceGrid } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import { isSport, SPORTS } from '@/lib/sports';
import type { Venue } from '@/lib/venues';
import { t } from '@/i18n/t';

type View = 'court' | 'table' | 'other';
/** Em que tela do quadro fica cada jogo */
const getView = (venue: Venue | 'other' | null): View =>
  venue === 'other' || venue === 'field' || venue === 'desk' ? 'other' : isSport(venue) && SPORTS[venue].family !== 'court' ? 'table' : 'court';

/** Um pedaço de cada um */
const Pieces = ({ venues }: { venues: Venue[] }) =>
  <span className="flex">{venues.map(venue => <VenueMini key={venue} venue={venue} isWide className="h-14 min-w-0 flex-1 shrink rounded-none" />)}</span>;

interface GameGridProps {
  options: { venue: Venue; label: string }[];
  /** `other`: a regra de antes, de um jogo que não estava na lista */
  venue: Venue | 'other' | null;
  onPick: (venue: Venue) => void;
}

/** São muitos: os de quadra aparecem primeiro, e os outros abrem os seus. "Outro" também tem desenho: na quadra ou na mesa. */
export function GameGrid({ options, venue, onPick }: GameGridProps) {
  const [view, setView] = useState(() => getView(venue));
  const isOther = view === 'other';
  return (
    <ChoiceGrid<Venue | 'switch' | 'other'>
      isDense
      label={t('Jogo')}
      value={isOther && venue === 'other' ? null : venue}
      choices={[
        ...options
          .filter(option => getView(option.venue) === view)
          .map(option => ({ value: option.venue, label: option.label, art: <VenueMini venue={option.venue} isWide className="h-14 w-full rounded-none" /> })),
        ...(isOther ? [] : [view === 'table' ? { value: 'switch' as const, label: t('Ver os de quadra') } : { value: 'switch' as const, label: t('Raquete, mesa ou luta'), art: <Pieces venues={['table', 'cards', 'judo']} /> }]),
        isOther ? { value: 'other', label: t('Ver a lista de jogos') } : { value: 'other', label: t('Outro'), art: <Pieces venues={['field', 'desk']} /> },
      ]}
      onPick={value => {
        if (value === 'switch') setView(view === 'table' ? 'court' : 'table');
        else if (value === 'other') setView(isOther ? 'court' : 'other');
        else onPick(value);
      }}
    />
  );
}
