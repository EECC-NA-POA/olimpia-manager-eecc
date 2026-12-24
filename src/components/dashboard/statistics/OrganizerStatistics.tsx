import type { UseQueryResult } from '@tanstack/react-query';
import { useEventBranches } from '@/hooks/useEventBranches';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { type BranchStats, getBranchStats } from '@/lib/eventStats';
import { hasVacancy, isListedModality } from '@/lib/modalityEligibility';
import { countText } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { AthleteManagement, BranchMoney } from '@/types/api';
import type { AthleteFilterValues } from '../AthleteFilters';
import { RankedBars } from '../charts/RankedBars';
import { CardQuery, NameList, StatCard, StatLabel } from '../charts/StatCard';
import { ApprovalRow } from './ApprovalRow';
import { EventNumbers } from './EventNumbers';
import { PaymentCards } from './PaymentCards';
import { PeopleHero } from './PeopleHero';
import { showNumber } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

interface OrganizerStatisticsProps {
  eventId: string;
  athletes: UseQueryResult<AthleteManagement[]>;
  analytics: UseQueryResult<BranchMoney[]>;
  onOpenAthletes: (filters: Partial<AthleteFilterValues>) => void;
  onOpenEnrollments: () => void;
}

export function OrganizerStatistics({ eventId, athletes, analytics, onOpenAthletes, onOpenEnrollments }: OrganizerStatisticsProps) {
  const modalities = useEventModalities(eventId);
  const branches = useEventBranches(eventId);

  return (
    <EventNumbers eventId={eventId} athletes={athletes} others={[analytics, modalities, branches]} emptyTitle={t('Ninguém se inscreveu ainda')}>
      {(people, event) => {
        const isOver = getEnrollmentStatus(event) === 'event_closed';
        const branchStats = branches.data && getBranchStats(branches.data, people, []);
        const isSingleBranch = branchStats?.length < 2;
        return (
          // Duas colunas no computador. Na tela larga são três, e com várias sedes os cartões se soltam das colunas
          <div className="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-2 2xl:grid-cols-3 2xl:items-stretch">
            {!isOver && <ApprovalRow people={people} onOpen={onOpenEnrollments} className="lg:col-span-full" />}
            <PeopleHero people={people} event={event} label={people.length === 1 ? t('pessoa no evento') : t('pessoas no evento')} />
            <div className={cn('flex flex-col gap-4 md:gap-6', isSingleBranch ? '2xl:row-span-2' : '2xl:contents')}>
              <PaymentCards people={people} analytics={analytics} isOver={isOver} onOpenAthletes={onOpenAthletes} />
            </div>
            <div className={cn('flex flex-col gap-4 md:gap-6', isSingleBranch ? '2xl:col-span-2' : '2xl:contents')}>
              <CardQuery query={modalities} errorMessage={t('Não foi possível carregar as modalidades')}>
                {data => <VacanciesCard modalities={data.filter(isListedModality)} />}
              </CardQuery>
              {!isSingleBranch && (
                <CardQuery query={branches} errorMessage={t('Não foi possível carregar as sedes')}>
                  {() => <BranchesCard branches={branchStats!} isOver={isOver} onOpenAthletes={onOpenAthletes} />}
                </CardQuery>
              )}
            </div>
          </div>
        );
      }}
    </EventNumbers>
  );
}

function VacanciesCard({ modalities }: { modalities: EventModality[] }) {
  const rows = modalities
    .map(modality => {
      const taken = modality.vagas_ocupadas ?? 0;
      const isFull = !hasVacancy(modality);
      const limit = modality.limite_vagas || null;
      return { id: modality.id.toString(), name: getModalityLabel(modality), taken, limit, isFull, isEmpty: !isFull && taken === 0 };
    })
    .sort((a, b) =>
      Number(b.isFull) - Number(a.isFull)
      || Number(a.isEmpty) - Number(b.isEmpty)
      || Number(!!b.limit) - Number(!!a.limit)
      || (b.limit ? b.taken / b.limit - a.taken / a.limit : b.taken - a.taken)
      || a.name.localeCompare(b.name, 'pt-BR')
    );
  const fullCount = rows.filter(({ isFull }) => isFull).length;
  const emptyNames = rows.filter(({ isEmpty }) => isEmpty).map(({ name }) => name);

  if (rows.length === 0) return <StatCard title={t('Nenhuma modalidade aberta ainda')} />;
  if (emptyNames.length === rows.length) {
    return <StatCard title={t('Ninguém foi confirmado em modalidade ainda')}><p className="mt-2">{t('Todas as vagas estão livres.')}</p></StatCard>;
  }

  const fullText = countText(fullCount, t('modalidade lotada'), t('modalidades lotadas'));
  const title = fullCount === rows.length ? t('Todas as modalidades estão lotadas')
    : fullCount > 0 && emptyNames.length > 0 ? t`${fullText}, ${emptyNames.length} sem ninguém confirmado`
    : fullCount > 0 ? fullText
    : emptyNames.length > 0 ? t`${countText(emptyNames.length, t('modalidade'), t('modalidades'))} sem ninguém confirmado`
    : t('Todas as modalidades têm vaga');

  return (
    <StatCard title={title}>
      {emptyNames.length > 0 && <NameList label={fullCount > 0 && t('Sem ninguém confirmado:')} names={emptyNames} max={5} />}
      <StatLabel>{t('Vagas ocupadas')}</StatLabel>
      <RankedBars
        max={1}
        initialCount={5}
        items={rows.map(({ id, name, taken, limit, isFull }) => ({
          id,
          name,
          value: limit && taken / limit,
          label: limit ? t`${taken} de ${limit}` : `${taken}`,
          detail: isFull && (!limit || taken < limit) ? t('Marcada como esgotada') : limit ? undefined : t('Sem limite de vagas'),
        }))}
      />
    </StatCard>
  );
}

interface BranchesCardProps {
  branches: BranchStats[];
  isOver: boolean;
  onOpenAthletes: (filters: Partial<AthleteFilterValues>) => void;
}

function BranchesCard({ branches, isOver, onOpenAthletes }: BranchesCardProps) {
  const emptyNames = branches.filter(({ people }) => people === 0).map(({ nome }) => nome);
  const count = emptyNames.length;
  const title = count === 0 ? t`As ${branches.length} sedes ${isOver ? bit`tiveram` : bit`já têm`} gente`
    : t`${count} das ${branches.length} sedes ${isOver ? bit`${count === 1 ? bit`ficou` : bit`ficaram`} sem ninguém` : bit`ainda não ${count === 1 ? bit`tem` : bit`têm`} ninguém`}`;

  return (
    <StatCard title={title}>
      {count > 0 && <NameList names={emptyNames} max={10} />}
      <StatLabel>{t('Pessoas por sede')}</StatLabel>
      <RankedBars
        items={branches.map(({ id, nome, people }) => ({
          id,
          name: nome,
          value: people,
          label: showNumber(people),
          onSelect: people > 0 ? () => onOpenAthletes({ branch: id }) : undefined,
        }))}
      />
    </StatCard>
  );
}
