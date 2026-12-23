import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getTeamColors } from '@/components/venue/Piece';
import { StartBoard } from '@/components/venue/StartBoard';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { countEntrants } from '@/lib/planText';
import type { RaceVenue } from '@/lib/venues';
import type { PlannerProps } from './board';
import { PlanHeader } from './PlanHeader';
import { StartGroupNote } from './StartGroupNote';
import { START_TEXT, StartSheets } from './StartSheets';

/** Todos largam juntos: não há o que montar, só ver quem está na linha e imprimir */
export function TogetherPlan({ eventId, modality, fields, entrants, onBack, venue }: PlannerProps & { venue: RaceVenue | null }) {
  const [seenId, setSeenId] = useState<string | null>(null);
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  const getColor = useMemo(() => getTeamColors(entrants.map(({ branchName }) => branchName)), [entrants]);
  const seen = entrants.find(({ id }) => id === seenId);
  const title = `${countEntrants(entrants.length, isTeamModality(modality))} ${entrants.length === 1 ? 'larga' : 'largam juntas'}`;

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PlanHeader modality={modality} onBack={onBack} />
      <div className="flex h-14 flex-col justify-center" aria-live="polite">
        <p className="truncate font-display text-[26px] font-bold leading-8">{seen ? [seen.number, seen.name].filter(Boolean).join(' ') : title}</p>
        <p className="truncate text-sm">{seen ? seen.branchName : 'Toque em um número para ver de quem é.'}</p>
      </div>
      <StartBoard
        venue={venue}
        label={title}
        people={entrants.map(({ id, name, number, branchName, isWoman }) => ({
          name, number, isWoman, detail: branchName, color: getColor(branchName),
          tone: id === seenId ? 'selected' as const : undefined,
          onPick: () => setSeenId(id === seenId ? null : id),
        }))}
      />
      <StartGroupNote eventId={eventId} modalityId={modality.id} />
      <Button variant="outline" className="w-full" onClick={() => setPrintedAt(new Date())}>
        <Printer className="mr-2 h-4 w-4" />
        Imprimir a lista de largada
      </Button>
      {printedAt && (
        <StartSheets
          key={printedAt.getTime()}
          text={START_TEXT}
          title={getModalityLabel(modality)}
          fields={fields}
          printedAt={printedAt}
          runners={entrants.map(({ id }) => ({ id, heat: 1, lane: null }))}
          entrants={entrants}
          size={entrants.length}
          plan={null}
        />
      )}
    </div>
  );
}
