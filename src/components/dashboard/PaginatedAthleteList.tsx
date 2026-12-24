import { useRef } from 'react';
import { AthleteRow } from '@/components/athlete-card/AthleteRow';
import { Button } from '@/components/ui/button';
import { useMediaQuery } from '@/hooks/use-mobile';
import type { AthleteManagement } from '@/lib/api';
import { countText } from '@/lib/text';
import { AthleteTable } from './AthleteTable';
import { Pager } from './components/Pager';
import { t } from '@/i18n/t';

const ITEMS_PER_PAGE = 20;

interface PaginatedAthleteListProps {
  athletes: AthleteManagement[];
  currentUserId?: string;
  showBranch: boolean;
  onSelect: (athleteId: string) => void;
  /** Só quando há filtro escolhido */
  onClearFilters?: () => void;
  chosenPage: number;
  onPageChange: (page: number) => void;
}

export function PaginatedAthleteList({
  athletes, currentUserId, showBranch, onSelect, onClearFilters, chosenPage, onPageChange,
}: PaginatedAthleteListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  // Com o menu do lado, a tabela só cabe daqui para cima
  const hasRoomForTable = useMediaQuery('(min-width: 1100px)');

  const totalPages = Math.max(1, Math.ceil(athletes.length / ITEMS_PER_PAGE));
  const page = Math.min(chosenPage, totalPages);
  const pageAthletes = athletes.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const goToPage = (newPage: number) => {
    onPageChange(newPage);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  if (athletes.length === 0) {
    return (
      <div className="space-y-4 py-8 text-center">
        <p className="text-muted-foreground">{t('Ninguém encontrado com estes filtros.')}</p>
        <Button variant="outline" onClick={onClearFilters}>{t('Limpar filtros')}</Button>
      </div>
    );
  }

  return (
    <div ref={listRef} className="scroll-mt-20 space-y-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">{countText(athletes.length, t('pessoa'), t('pessoas'))}</p>
        {onClearFilters && <Button variant="link" className="px-0" onClick={onClearFilters}>{t('Limpar filtros')}</Button>}
      </div>

      {hasRoomForTable ? (
        <AthleteTable athletes={pageAthletes} currentUserId={currentUserId} showBranch={showBranch} onSelect={onSelect} />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {pageAthletes.map(athlete => (
            <AthleteRow
              key={athlete.id}
              athlete={athlete}
              isCurrentUser={athlete.id === currentUserId}
              showBranch={showBranch}
              onOpen={() => onSelect(athlete.id)}
            />
          ))}
        </ul>
      )}
      <Pager page={page} totalPages={totalPages} onChange={goToPage} />
    </div>
  );
}
