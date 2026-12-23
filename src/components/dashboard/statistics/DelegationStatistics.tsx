import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { groupBy } from '@/lib/attendanceReport';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { countText } from '@/lib/text';
import type { AthleteManagement, BranchMoney } from '@/types/api';
import type { AthleteFilterValues } from '../AthleteFilters';
import { ActionRow } from '../charts/ActionRow';
import { RankedBars } from '../charts/RankedBars';
import { CardQuery, StatCard, StatLabel } from '../charts/StatCard';
import type { EnrolledUser } from '../types/enrollmentTypes';
import { ApprovalRow } from './ApprovalRow';
import { EventNumbers } from './EventNumbers';
import { PaymentCards } from './PaymentCards';
import { PeopleHero } from './PeopleHero';

const LIST_SIZE = 5;
const STEP = 10;

interface DelegationStatisticsProps {
  eventId: string;
  athletes: UseQueryResult<AthleteManagement[]>;
  analytics: UseQueryResult<BranchMoney[]>;
  /** Inscrições confirmadas */
  enrollments: UseQueryResult<EnrolledUser[]>;
  hasManyBranches: boolean;
  onOpenAthletes: (filters: Partial<AthleteFilterValues>) => void;
  onOpenEnrollments: () => void;
}

export function DelegationStatistics({ eventId, athletes, analytics, enrollments, hasManyBranches, onOpenAthletes, onOpenEnrollments }: DelegationStatisticsProps) {
  const owner = hasManyBranches ? 'das suas sedes' : 'da sua sede';

  return (
    <EventNumbers eventId={eventId} athletes={athletes} others={[analytics, enrollments]} emptyTitle={`Ninguém ${owner} se inscreveu ainda`}>
      {(people, event) => {
        const isOver = getEnrollmentStatus(event) === 'event_closed';
        return (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-6 2xl:grid-cols-3">
            {!isOver && (
              <div className="flex flex-col gap-4 md:col-span-full md:flex-row md:items-start md:gap-6">
                <UndecidedRow people={people} showBranch={hasManyBranches} onOpenPerson={name => onOpenAthletes({ name })} />
                <ApprovalRow people={people} onOpen={onOpenEnrollments} className="md:flex-1" />
              </div>
            )}
            <PeopleHero people={people} event={event} label={`${people.length === 1 ? 'pessoa' : 'pessoas'} ${owner}`} />
            <div className="flex flex-col gap-4 md:gap-6 2xl:row-span-2">
              <PaymentCards people={people} analytics={analytics} isDelegation isOver={isOver} onOpenAthletes={onOpenAthletes} />
            </div>
            <div className="2xl:col-span-2">
              <CardQuery query={enrollments} errorMessage="Não foi possível carregar as modalidades">
                {data => <ModalitiesCard enrollments={data} hasManyBranches={hasManyBranches} />}
              </CardQuery>
            </div>
          </div>
        );
      }}
    </EventNumbers>
  );
}

interface UndecidedRowProps {
  people: AthleteManagement[];
  showBranch: boolean;
  onOpenPerson: (name: string) => void;
}

/** Quem entrou no evento e não está em nenhuma modalidade. O Público Geral só assiste, e quem cancelou não vem. */
function UndecidedRow({ people, showBranch, onOpenPerson }: UndecidedRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(LIST_SIZE);
  const undecided = people
    .filter(({ isAudience, status_pagamento, modalidades }) =>
      !isAudience && status_pagamento !== 'cancelado' && !modalidades.some(({ status }) => isActiveEnrollment(status)))
    .sort((a, b) => (a.nome_atleta ?? '').localeCompare(b.nome_atleta ?? '', 'pt-BR'));
  const hiddenCount = undecided.length - visibleCount;
  if (undecided.length === 0) return null;

  return (
    <ActionRow
      count={undecided.length}
      label={undecided.length === 1 ? 'pessoa ainda não escolheu modalidade' : 'pessoas ainda não escolheram modalidade'}
      onClick={() => setIsOpen(!isOpen)}
      isOpen={isOpen}
      className="md:flex-1"
    >
      {isOpen && (
        <div className="border-t px-3 pb-3 md:px-4 md:pb-4">
          <ul className="divide-y">
            {undecided.slice(0, visibleCount).map(({ id, nome_atleta, numero_identificador, filial_nome }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onOpenPerson(nome_atleta)}
                  className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-1.5 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{nome_atleta}</span>
                    <span className="block break-words text-sm text-muted-foreground">
                      {[numero_identificador && `Nº ${numero_identificador}`, showBranch && filial_nome].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 && <Button variant="outline" className="mt-2 w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>Mostrar mais ({hiddenCount})</Button>}
        </div>
      )}
    </ActionRow>
  );
}

function ModalitiesCard({ enrollments, hasManyBranches }: { enrollments: EnrolledUser[]; hasManyBranches: boolean }) {
  const modalities = [...groupBy(enrollments, ({ modalidade_nome }) => modalidade_nome)]
    .map(([name, { length: count }]) => ({ id: name, name, value: count, label: `${count}` }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'pt-BR'));
  if (modalities.length === 0) {
    return <StatCard title={`Ninguém ${hasManyBranches ? 'das suas sedes' : 'da sua sede'} foi confirmado em modalidade ainda`} />;
  }
  return (
    <StatCard title={`${hasManyBranches ? 'As suas sedes estão' : 'A sua sede está'} em ${countText(modalities.length, 'modalidade', 'modalidades')}`}>
      <StatLabel>Atletas confirmados</StatLabel>
      <RankedBars items={modalities} initialCount={LIST_SIZE} />
    </StatCard>
  );
}
