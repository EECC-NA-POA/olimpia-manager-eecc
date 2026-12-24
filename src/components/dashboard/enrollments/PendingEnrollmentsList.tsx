import { useMemo, useRef, useState } from 'react';
import { isThisYear } from 'date-fns';
import { getAthleteBranches } from '@/hooks/useBranchOptions';
import type { PendingEnrollment } from '@/hooks/usePendingEnrollments';
import { isPaymentSettled } from '@/lib/athleteStatus';
import { countText, matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { AthleteManagement } from '@/types/api';
import { Pager } from '../components/Pager';
import { SearchInput } from '../components/SearchInput';
import { ReviewButtons } from './ReviewButtons';
import { useReviewEnrollments } from './useReviewEnrollments';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

const PEOPLE_PER_PAGE = 10;

interface PendingPerson {
  id: string;
  name: string;
  branch: string;
  isPaid: boolean;
  enrollments: PendingEnrollment[];
}

const GROUPS = [
  { title: t('Pagamento em dia'), isPaid: true },
  { title: t('Falta confirmar o pagamento'), isPaid: false },
];

/** Quem está em dia vem primeiro, e as páginas seguem essa ordem */
const groupByPerson = (enrollments: PendingEnrollment[], paidIds: Set<string>): PendingPerson[] => {
  const people = new Map<string, PendingPerson>();
  for (const enrollment of enrollments) {
    const { atleta_id: id, nome_atleta: name, filial: branch } = enrollment;
    const person = people.get(id) ?? { id, name, branch, isPaid: paidIds.has(id), enrollments: [] };
    person.enrollments.push(enrollment);
    people.set(id, person);
  }
  return [...people.values()].sort((a, b) =>
    Number(b.isPaid) - Number(a.isPaid) || a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
  );
};

const getRequestText = (value: string) => {
  const date = new Date(value);
  return t`pedido em ${showDate(date, isThisYear(date) ? 'dd/MM' : 'dd/MM/yyyy')}`;
};

interface PendingEnrollmentsListProps {
  enrollments: PendingEnrollment[];
  /** A mesma lista da seção Atletas: as duas telas têm de dizer a mesma coisa sobre o pagamento */
  athletes: AthleteManagement[];
  readOnly: boolean;
}

export function PendingEnrollmentsList({ enrollments, athletes, readOnly }: PendingEnrollmentsListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [chosenPage, setChosenPage] = useState(1);
  const { ask, isSaving, questionDialog } = useReviewEnrollments();

  const people = useMemo(() => {
    const paid = athletes.filter(({ status_pagamento }) => isPaymentSettled(status_pagamento));
    return groupByPerson(enrollments, new Set(paid.map(({ id }) => id)));
  }, [enrollments, athletes]);
  const hasManyBranches = getAthleteBranches(athletes).length > 1;

  const found = people.filter(({ name }) => matchesSearch(name, search));
  const totalPages = Math.max(1, Math.ceil(found.length / PEOPLE_PER_PAGE));
  const page = Math.min(chosenPage, totalPages);
  const pagePeople = found.slice((page - 1) * PEOPLE_PER_PAGE, page * PEOPLE_PER_PAGE);

  const goToPage = (newPage: number) => {
    setChosenPage(newPage);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  const renderButtons = ({ name, isPaid }: PendingPerson, chosen: PendingEnrollment[]) => !readOnly && (
    <ReviewButtons
      name={chosen.length === 1 ? t`${chosen[0].modalidade_nome} de ${name}` : t`todas as ${chosen.length} de ${name}`}
      count={chosen.length === 1 ? undefined : chosen.length}
      isSaving={isSaving({ enrollments: chosen })}
      onReview={status => ask({ athleteName: name, isPaid, enrollments: chosen, status })}
    />
  );

  return (
    <div ref={listRef} className="scroll-mt-20 space-y-4">
      {people.length > PEOPLE_PER_PAGE && (
        <SearchInput value={search} onChange={value => { setSearch(value); setChosenPage(1); }} />
      )}
      {found.length === 0 && <p className="py-8 text-center text-muted-foreground">{t('Ninguém encontrado com esta busca.')}</p>}

      {GROUPS.filter(({ isPaid }) => pagePeople.some(person => person.isPaid === isPaid)).map(({ title, isPaid }) => (
        <section key={title} className="space-y-2">
          <h2 className="font-semibold">
            {title}: {countText(found.filter(person => person.isPaid === isPaid).length, t('pessoa'), t('pessoas'))}
          </h2>
          <ul className={cn('divide-y rounded-xl border bg-card', !isPaid && 'border-amber-300')}>
            {pagePeople.filter(person => person.isPaid === isPaid).map(person => (
              <li key={person.id} className="space-y-2 px-4 py-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-4 lg:space-y-0">
                <div className={cn(!readOnly && 'lg:pt-2')}>
                  <h3 className="break-words font-semibold leading-snug">{person.name}</h3>
                  {hasManyBranches && <p className="text-sm text-muted-foreground">{person.branch}</p>}
                </div>
                <ul className="space-y-3">
                  {person.enrollments.map(enrollment => (
                    <li key={enrollment.id} className="space-y-2 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:space-y-0">
                      <p className="min-w-0 break-words">
                        <span className="font-medium">{enrollment.modalidade_nome}</span>{' '}
                        {enrollment.data_inscricao && (
                          <span className="whitespace-nowrap text-sm text-muted-foreground">{getRequestText(enrollment.data_inscricao)}</span>
                        )}
                      </p>
                      {renderButtons(person, [enrollment])}
                    </li>
                  ))}
                  {!readOnly && person.enrollments.length > 1 && <li>{renderButtons(person, person.enrollments)}</li>}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Pager page={page} totalPages={totalPages} onChange={goToPage} />
      {questionDialog}
    </div>
  );
}
