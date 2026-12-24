import { ChevronRight } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { MoreButton } from '@/components/ui/row-box';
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
import { bit, t } from '@/i18n/t';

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
  onOpenPerson: (id: string) => void;
  onOpenEnrollments: () => void;
}

export function DelegationStatistics({ eventId, athletes, analytics, enrollments, hasManyBranches, onOpenAthletes, onOpenPerson, onOpenEnrollments }: DelegationStatisticsProps) {
  const owner = hasManyBranches ? t('das suas sedes') : t('da sua sede');

  return (
    <EventNumbers eventId={eventId} athletes={athletes} others={[analytics, enrollments]} emptyTitle={t`Ninguém ${owner} se inscreveu ainda`}>
      {(people, event) => {
        const status = getEnrollmentStatus(event);
        const isOver = status === 'event_closed';
        return (
          <div className="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-2 2xl:grid-cols-3">
            {/* Com o evento suspenso a delegação só consulta: nada pode esperar por ela */}
            {!isOver && status !== 'suspended' && (
              <div className="flex flex-col gap-4 md:gap-6 lg:col-span-full lg:flex-row lg:items-start">
                <UndecidedRow people={people} showBranch={hasManyBranches} onOpenPerson={onOpenPerson} />
                <ApprovalRow people={people} onOpen={onOpenEnrollments} className="lg:flex-1" />
              </div>
            )}
            <PeopleHero people={people} event={event} label={t`${people.length === 1 ? bit`pessoa` : bit`pessoas`} ${owner}`} />
            <div className="flex flex-col gap-4 md:gap-6 2xl:row-span-2">
              <PaymentCards people={people} analytics={analytics} isDelegation isOver={isOver} onOpenAthletes={onOpenAthletes} />
            </div>
            <div className="2xl:col-span-2">
              <CardQuery query={enrollments} errorMessage={t('Não foi possível carregar as modalidades')}>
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
  onOpenPerson: (id: string) => void;
}

/** Quem entrou no evento e não está em nenhuma modalidade. O Público Geral só assiste, e quem cancelou não vem. */
function UndecidedRow({ people, showBranch, onOpenPerson }: UndecidedRowProps) {
  // Quantos nomes estão abertos fica no endereço: ao fechar a ficha de alguém, a lista está como estava
  const [params, setParams] = useSearchParams();
  const visibleCount = Number(params.get('nomes')) || 0;
  const isOpen = visibleCount > 0;
  const showNames = (count: number) => {
    const { nomes: _nomes, ...rest } = Object.fromEntries(params);
    setParams(count > 0 ? { ...rest, nomes: `${count}` } : rest, { replace: true });
  };
  const undecided = people
    .filter(({ isAudience, status_pagamento, modalidades }) =>
      !isAudience && status_pagamento !== 'cancelado' && !modalidades.some(({ status }) => isActiveEnrollment(status)))
    .sort((a, b) => (a.nome_atleta ?? '').localeCompare(b.nome_atleta ?? '', 'pt-BR'));
  const hiddenCount = undecided.length - visibleCount;
  if (undecided.length === 0) return null;

  return (
    <ActionRow
      count={undecided.length}
      label={undecided.length === 1 ? t('pessoa ainda não escolheu modalidade') : t('pessoas ainda não escolheram modalidade')}
      onClick={() => showNames(isOpen ? 0 : LIST_SIZE)}
      isOpen={isOpen}
      className="lg:flex-1"
    >
      {isOpen && (
        <div className="border-t px-3 pb-3 md:px-4 md:pb-4">
          {undecided.some(({ isAudience }) => isAudience === undefined) && (
            <p className="pt-3 text-sm text-muted-foreground">{t('Quem só vai assistir também pode aparecer aqui.')}</p>
          )}
          <ul className="divide-y">
            {undecided.slice(0, visibleCount).map(({ id, nome_atleta, numero_identificador, filial_nome }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onOpenPerson(id)}
                  className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-1.5 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{nome_atleta}</span>
                    <span className="block break-words text-sm text-muted-foreground">
                      {[numero_identificador && t`Nº ${numero_identificador}`, showBranch && filial_nome].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
          <MoreButton hiddenCount={hiddenCount} className="mt-2" onClick={() => showNames(visibleCount + STEP)} />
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
    return <StatCard title={t`Ninguém ${hasManyBranches ? bit`das suas sedes` : bit`da sua sede`} foi confirmado em modalidade ainda`} />;
  }
  return (
    <StatCard title={t`${hasManyBranches ? bit`As suas sedes estão` : bit`A sua sede está`} em ${countText(modalities.length, t('modalidade'), t('modalidades'))}`}>
      <StatLabel>{t('Atletas confirmados')}</StatLabel>
      <RankedBars items={modalities} initialCount={LIST_SIZE} />
    </StatCard>
  );
}
