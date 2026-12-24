import { type ReactNode, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { StatCard } from '@/components/dashboard/charts/StatCard';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { MoreButton } from '@/components/ui/row-box';
import type { AttendanceStatus } from '@/lib/api/attendance';
import { type AthleteAttendance, getMissedStreak } from '@/lib/attendanceReport';
import { countText, searchPeople } from '@/lib/text';
import { cn } from '@/lib/utils';
import { getRepresentationLabel } from './representation';
import { showDate } from '@/i18n/format';
import { t, tAs } from '@/i18n/t';

const FIRST_COUNT = 5;
const STRIP_SIZE = 5;
/** Uma falta só acontece. Duas seguidas já pedem uma ligação. */
const MIN_STREAK = 2;
const STEP = 20;
const SEARCH_FROM = 8;

export interface AttendancePerson extends AthleteAttendance {
  name: string;
  number?: string;
}

const STATUS: Record<AttendanceStatus, { label: string; className: string }> = {
  presente: { label: t('Presente'), className: 'text-green-800' },
  atrasado: { label: t('Atrasado'), className: 'text-amber-800' },
  ausente: { label: t('Ausente'), className: 'text-red-700' },
};

const getMissedText = ({ ausente, total }: AttendancePerson) =>
  tAs('faltas em chamadas')`${ausente === 0 ? t('Nenhuma falta') : countText(ausente, t('falta'), t('faltas'))} em ${countText(total, t('chamada'), t('chamadas'))}`;

interface MissedStreaksCardProps {
  athletes: AttendancePerson[];
  showModality: boolean;
  className?: string;
}

export function MissedStreaksCard({ athletes, showModality, className }: MissedStreaksCardProps) {
  // `athletes` já vem por total de faltas e nome: a ordem é mantida entre quem tem a mesma sequência
  const missing = athletes
    .map(athlete => ({ athlete, ...getMissedStreak(athlete.history) }))
    .filter(({ missed }) => missed >= MIN_STREAK)
    .sort((a, b) => b.missed - a.missed);

  if (missing.length === 0) {
    return <StatCard title={t('Ninguém com faltas seguidas')} className={className}><p className="mt-2">{t('Ninguém está faltando há duas chamadas ou mais.')}</p></StatCard>;
  }
  return (
    <StatCard title={countText(missing.length, t('pessoa com faltas seguidas'), t('pessoas com faltas seguidas'))} className={className}>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-hidden>
        <span className="flex items-center gap-1.5"><Mark came />{t('veio')}</span>
        <span className="flex items-center gap-1.5"><Mark />{t('faltou')}</span>
        <span className="ml-auto">{t`últimas ${STRIP_SIZE} chamadas`}</span>
      </p>
      <PersonList
        rows={missing.map(({ athlete, calls, missed }) => ({
          athlete,
          details: [
            [athlete.number && t`Nº ${athlete.number}`, t`${missed} faltas seguidas`].filter(Boolean).join(', '),
            showModality && getRepresentationLabel(calls[0].rollCall.representation),
          ],
          aside: <Strip statuses={calls.slice(0, STRIP_SIZE).map(({ status }) => status).reverse()} />,
        }))}
      />
    </StatCard>
  );
}

const Mark = ({ came }: { came?: boolean }) => came
  ? <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-primary" />
  : <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 border-olimpics-orange-strong"><span className="h-0.5 w-1.5 bg-olimpics-orange-strong" /></span>;

/** Da mais antiga para a mais nova */
function Strip({ statuses }: { statuses: AttendanceStatus[] }) {
  const cameList = statuses.map(status => status !== 'ausente');
  return (
    <span
      role="img"
      aria-label={t`Últimas ${statuses.length} chamadas, da mais antiga para a mais nova: ${cameList.map(came => came ? 'veio' : 'faltou').join(', ')}`}
      className="flex shrink-0 gap-[3px]"
    >
      {cameList.map((came, index) => <Mark key={index} came={came} />)}
    </span>
  );
}

export function PeopleCard({ athletes, className }: { athletes: AttendancePerson[]; className?: string }) {
  const [search, setSearch] = useState('');
  // Na tela larga o cartão tem uma coluna só para ele, e a lista já vem aberta
  const [isWide] = useState(() => window.matchMedia('(min-width: 1536px)').matches);
  const [showsAll, setShowsAll] = useState(isWide || athletes.length <= SEARCH_FROM);
  const found = searchPeople(athletes, search);

  return (
    <StatCard title={t('Ver uma pessoa')} className={className}>
      {athletes.length > SEARCH_FROM && <div className="mt-3"><SearchInput label={t('Nome ou número')} value={search} onChange={setSearch} /></div>}
      {!search.trim() && !showsAll ? (
        <Button variant="outline" className="mt-3 w-full" aria-expanded={false} onClick={() => setShowsAll(true)}>{t`Ver as ${athletes.length} pessoas`}</Button>
      ) : found.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">{t('Ninguém encontrado com este nome ou número.')}</p>
      ) : (
        <PersonList
          key={search}
          firstCount={isWide ? 10 : STEP}
          rows={found.map(athlete => ({ athlete, details: [[athlete.number && t`Nº ${athlete.number}`, getMissedText(athlete)].filter(Boolean).join(', ')] }))}
        />
      )}
    </StatCard>
  );
}

interface PersonListProps {
  rows: { athlete: AttendancePerson; details: (string | false)[]; aside?: ReactNode }[];
  firstCount?: number;
}

/** Tocar no nome abre as chamadas da pessoa, da mais nova para a mais antiga. Em cartão largo, a lista vira duas colunas. */
function PersonList({ rows, firstCount = FIRST_COUNT }: PersonListProps) {
  const [visibleCount, setVisibleCount] = useState(firstCount);
  const [openId, setOpenId] = useState<string | null>(null);
  const hiddenCount = rows.length - visibleCount;

  return (
    <>
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-8">
        {rows.slice(0, visibleCount).map(({ athlete, details, aside }) => {
          const isOpen = openId === athlete.id;
          return (
            <li key={athlete.id} className="min-w-0 border-t">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : athlete.id)}
                className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{athlete.name}</span>
                  {details.map(detail => detail && <span key={detail} className="block break-words text-sm text-muted-foreground">{detail}</span>)}
                </span>
                {aside}
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="mb-3 rounded-lg bg-muted p-3">
                  <p className="font-medium">{getMissedText(athlete)}</p>
                  <ul className="mt-2 space-y-2">
                    {athlete.history.map(({ rollCall, status }) => (
                      <li key={rollCall.id} className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 break-words">{showDate(new Date(rollCall.start), 'dd/MM/yyyy')}, {getRepresentationLabel(rollCall.representation)}</span>
                        <span className={cn('shrink-0 font-semibold', STATUS[status].className)}>{STATUS[status].label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <MoreButton hiddenCount={hiddenCount} className="mt-2" onClick={() => setVisibleCount(visibleCount + STEP)} />
    </>
  );
}
