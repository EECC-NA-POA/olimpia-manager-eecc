import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Entrant } from '@/hooks/useEntrants';
import { cn } from '@/lib/utils';
import { getPlacements } from '@/lib/scoring';
import { describeSituation, type PanelScore } from '@/lib/votes';

/** Ouro, prata e bronze */
const MEDALS = ['bg-[#F4C430]', 'bg-[#D5DBDF]', 'bg-[#E0A676]'];

interface CriteriaRankingProps {
  entrants: Entrant[];
  panels: Map<string, PanelScore>;
  /** Trabalho escrito ou exposto */
  isWork: boolean;
  onClose: () => void;
}

/** Pela média dos jurados. O atleta não vê: a colocação sai na premiação. */
export function CriteriaRanking({ entrants, panels, isWork, onClose }: CriteriaRankingProps) {
  const placements = getPlacements(
    entrants.map(({ id }) => ({ id, saved: panels.get(id)!.average ?? undefined })),
    { key: 'media', isTime: false, order: 'desc' },
  );
  const placeOf = ({ id }: Entrant) => placements.get(id) ?? Infinity;
  const ranked = [...entrants].sort((a, b) => placeOf(a) - placeOf(b) || a.name.localeCompare(b.name, 'pt-BR'));

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md gap-3 p-4">
        <DialogHeader>
          <DialogTitle>Classificação</DialogTitle>
          <DialogDescription className="text-base">Pela média dos jurados. Só a organização vê.</DialogDescription>
        </DialogHeader>
        <ol className="divide-y">
          {ranked.map(entrant => {
            const place = placements.get(entrant.id);
            const { average, situation } = panels.get(entrant.id)!;
            return (
              <li key={entrant.id} className="flex items-center gap-3 py-2">
                <span className={cn('grid h-10 w-12 shrink-0 place-items-center rounded-lg font-display text-2xl font-bold tabular-nums', place && MEDALS[place - 1] ? `${MEDALS[place - 1]} text-[#1A1206]` : 'bg-muted')}>
                  {place ? `${place}º` : '-'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold leading-5">{entrant.name}</span>
                  <span className="block text-sm text-gray-700">{entrant.branchName}</span>
                </span>
                {average ? <strong className="font-display text-[28px] font-bold tabular-nums">{average.text}</strong> : <span className="text-sm">{situation && describeSituation(situation, isWork)}</span>}
              </li>
            );
          })}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
