import { useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { CancelledEnrollment } from '@/hooks/useCancelledEnrollments';
import { getModalityStatusDisplay } from '@/lib/athleteStatus';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import { Pager } from '../components/Pager';
import { SearchInput } from '../components/SearchInput';

const PER_PAGE = 20;
const SEARCH_FROM = 9;

export function CancelledEnrollmentsList({ enrollments }: { enrollments: CancelledEnrollment[] }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [chosenPage, setChosenPage] = useState(1);

  const found = enrollments.filter(({ nome_atleta }) => matchesSearch(nome_atleta, search));
  const totalPages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const page = Math.min(chosenPage, totalPages);

  const goToPage = (newPage: number) => {
    setChosenPage(newPage);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div ref={listRef} className="scroll-mt-20 space-y-4">
      {enrollments.length >= SEARCH_FROM && (
        <SearchInput value={search} onChange={value => { setSearch(value); setChosenPage(1); }} />
      )}
      {found.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">Ninguém encontrado com esta busca.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(({ id, nome_atleta, modalidade_nome, filial, status, justificativa }) => {
            const { label, className } = getModalityStatusDisplay(status);
            return (
              <li key={id} className="space-y-0.5 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words font-semibold leading-snug">{nome_atleta}</p>
                  <Badge variant="outline" className={cn('shrink-0 border-transparent', className)}>{label}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{modalidade_nome} · {filial}</p>
                {justificativa && <p className="break-words text-sm">Motivo: {justificativa}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} totalPages={totalPages} onChange={goToPage} />
    </div>
  );
}
