import { useRef, useState } from 'react';
import { LayoutGrid, Table2 } from 'lucide-react';
import { AthleteCard } from '@/components/athlete-card/AthleteCard';
import { AthleteTable } from '@/components/dashboard/AthleteTable';
import { Pager } from '@/components/dashboard/components/Pager';
import { Button } from '@/components/ui/button';
import type { AthleteManagement } from '@/lib/api';

const ITEMS_PER_PAGE = 12;

interface PaginatedAthleteListProps {
  athletes: AthleteManagement[];
  currentUserId?: string;
  onSelect: (athleteId: string) => void;
}

export function PaginatedAthleteList({ athletes, currentUserId, onSelect }: PaginatedAthleteListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [chosenPage, setChosenPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(athletes.length / ITEMS_PER_PAGE));
  const page = Math.min(chosenPage, totalPages);
  const start = (page - 1) * ITEMS_PER_PAGE;

  const goToPage = (newPage: number) => {
    setChosenPage(newPage);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  if (athletes.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">Ninguém encontrado com estes filtros.</p>;
  }

  return (
    <div ref={listRef} className="scroll-mt-20 space-y-4">
      <div className="flex items-center justify-between">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {athletes.length === 1 ? '1 pessoa' : `${athletes.length} pessoas`}
        </p>
        <div className="hidden items-center gap-1 rounded-lg border bg-muted/30 p-1 md:flex">
          <Button
            variant={viewMode === 'cards' ? 'default' : 'ghost'}
            size="sm"
            aria-label="Ver em cartões"
            aria-pressed={viewMode === 'cards'}
            onClick={() => setViewMode('cards')}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'table' ? 'default' : 'ghost'}
            size="sm"
            aria-label="Ver em tabela"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
          >
            <Table2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <AthleteTable athletes={athletes} currentUserId={currentUserId} onSelect={onSelect} />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {athletes.slice(start, start + ITEMS_PER_PAGE).map(athlete => (
              <AthleteCard
                key={athlete.id}
                athlete={athlete}
                isCurrentUser={athlete.id === currentUserId}
                onOpen={() => onSelect(athlete.id)}
              />
            ))}
          </ul>
          <Pager page={page} totalPages={totalPages} onChange={goToPage} />
        </>
      )}
    </div>
  );
}
