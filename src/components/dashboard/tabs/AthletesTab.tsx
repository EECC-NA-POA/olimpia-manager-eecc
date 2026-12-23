import { useMemo, useState } from 'react';
import { AthleteDialog } from '@/components/athlete-card/AthleteDialog';
import { useAuth } from '@/contexts/AuthContext';
import { getAthleteBranches } from '@/hooks/useBranchOptions';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { matchesSearch } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { AthleteFilters, type AthleteFilterValues } from '../AthleteFilters';
import { PaginatedAthleteList } from '../PaginatedAthleteList';

interface AthletesTabProps {
  athletes: AthleteManagement[];
  eventId: string;
  filters: AthleteFilterValues;
  onFiltersChange: (filters: AthleteFilterValues) => void;
  enrollmentType: EnrollmentType;
}

const compareNames = (a: string | null, b: string | null) =>
  (a || '').localeCompare(b || '', 'pt-BR', { sensitivity: 'base' });

export function AthletesTab({ athletes, eventId, filters, onFiltersChange, enrollmentType }: AthletesTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const athletePanel = useUrlPanel('atleta');
  const [page, setPage] = useState(1);

  const branches = useMemo(() => getAthleteBranches(athletes), [athletes]);

  const filteredAthletes = useMemo(() => athletes
    .filter(athlete =>
      matchesSearch(athlete.nome_atleta, filters.name) &&
      (filters.branch === 'all' || athlete.filial_id === filters.branch) &&
      (filters.payment === 'all' || athlete.status_pagamento === filters.payment)
    )
    .sort((a, b) =>
      Number(b.id === user?.id) - Number(a.id === user?.id) || compareNames(a.nome_atleta, b.nome_atleta)
    ), [athletes, filters, user?.id]);

  // Vem da lista inteira: ao mudar o pagamento, a pessoa pode sair do filtro com a janela ainda aberta
  const selectedAthlete = athletes.find(({ id }) => id === athletePanel.value);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Atletas</h2>
      <AthleteFilters filters={filters} onChange={newFilters => { onFiltersChange(newFilters); setPage(1); }} branches={branches} />
      <PaginatedAthleteList
        athletes={filteredAthletes}
        currentUserId={user?.id}
        onSelect={athletePanel.open}
        chosenPage={page}
        onPageChange={setPage}
      />

      {selectedAthlete && (
        <AthleteDialog
          key={selectedAthlete.id}
          athlete={selectedAthlete}
          eventId={eventId}
          enrollmentType={enrollmentType}
          readOnly={!!readOnlyEvent?.isReadOnly}
          onClose={athletePanel.close}
        />
      )}
    </div>
  );
}
