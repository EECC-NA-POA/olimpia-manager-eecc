import { useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { FoldedSection } from '@/components/dashboard/components/FoldedSection';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { MoreButton, RowBox } from '@/components/ui/row-box';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { Representation } from '@/lib/api/attendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { searchPeople } from '@/lib/text';
import { getRepresentationLabel, hasManyBranches } from '@/components/attendance/representation';
import { groupByBranch } from './groupByBranch';
import { bit, t } from '@/i18n/t';

const SEARCH_FROM = 8;
const STEP = 50;

interface MonitorModalitiesProps {
  eventId: string;
  mine: Representation[];
}

export function MonitorModalities({ eventId, mine }: MonitorModalitiesProps) {
  if (mine.length === 0) {
    return <EmptyState title={t('Você não é monitor de nenhuma modalidade')} description={t('A organização ou a delegação escolhe quem é monitor em Representantes.')} />;
  }
  if (mine.length === 1) {
    return (
      <div className="space-y-4">
        <h2 className="break-words text-lg font-semibold">{getRepresentationLabel(mine[0])}</h2>
        <Athletes eventId={eventId} representation={mine[0]} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {mine.map(representation => (
        <Modality key={representation.id} eventId={eventId} representation={representation} hasManyBranches={hasManyBranches(mine)} />
      ))}
    </div>
  );
}

const getSummary = (athletes: NumberedAthlete[], { branchId, branchName }: Representation, hasManyBranches: boolean) => {
  if (athletes.length === 0) return t('Ninguém confirmado ainda');
  const total = athletes.length === 1 ? t('1 atleta') : t`${athletes.length} atletas`;
  return t`${total}, ${athletes.filter(athlete => athlete.branchId === branchId).length} ${hasManyBranches ? bit`de ${branchName}` : bit`da sua sede`}`;
};

interface ModalityProps {
  eventId: string;
  representation: Representation;
  /** Quem é monitor em mais de uma sede precisa do nome dela */
  hasManyBranches: boolean;
}

function Modality({ eventId, representation, hasManyBranches }: ModalityProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { data } = useNumberedAthletes(eventId, representation.modalityId);

  return (
    <FoldedSection
      title={getRepresentationLabel(representation)}
      hint={data && getSummary(data, representation, hasManyBranches)}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
    >
      <div className="pb-4 pt-1">
        <Athletes eventId={eventId} representation={representation} />
      </div>
    </FoldedSection>
  );
}

function Athletes({ eventId, representation }: { eventId: string; representation: Representation }) {
  const athletes = useNumberedAthletes(eventId, representation.modalityId);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(STEP);

  return (
    <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
      {data => {
        if (data.length === 0) return <p>{t('Ninguém confirmado ainda.')}</p>;
        const found = groupByBranch(searchPeople(data, search), representation.branchId);
        const people = found.flatMap(branch => branch.athletes);
        // Aos poucos, contando todas as sedes juntas
        const shown = groupByBranch(people.slice(0, visibleCount), representation.branchId);
        return (
          <div className="space-y-5">
            {data.length > SEARCH_FROM && (
              <div className="md:max-w-md">
                <SearchInput label={t('Buscar por nome ou número')} value={search} onChange={setSearch} />
              </div>
            )}
            {shown.length === 0 && <p className="py-6 text-center">{t('Ninguém com este nome ou número.')}</p>}
            {shown.map(({ id, name, athletes: branchAthletes }) => (
              <section key={id} className="space-y-2">
                <h3 className="break-words text-sm font-semibold">{name} ({found.find(branch => branch.id === id)!.athletes.length})</h3>
                <RowBox twoColumns>
                  {branchAthletes.map(athlete => (
                    <li key={athlete.id}>
                      <p className="flex h-full min-h-12 items-center gap-3 px-3 py-2">
                        <span className="min-w-10 shrink-0 text-center font-display text-xl font-bold leading-none tabular-nums text-olimpics-green-deep">{athlete.number}</span>
                        <span className="min-w-0 break-words leading-snug">{athlete.name}</span>
                      </p>
                    </li>
                  ))}
                </RowBox>
              </section>
            ))}
            <MoreButton hiddenCount={people.length - visibleCount} onClick={() => setVisibleCount(visibleCount + STEP)} />
          </div>
        );
      }}
    </QuerySection>
  );
}
