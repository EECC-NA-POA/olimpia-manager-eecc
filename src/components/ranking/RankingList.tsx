import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { fetchScoredModalities, getTeamKey } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { countEntrants } from '@/lib/planText';
import { matchesSearch } from '@/lib/text';
import { getRankingPath, type RankingLinkState } from './rankingPath';

const SEARCH_FROM = 8;

interface Row {
  item: PlanItem;
  name: string;
  scored: number;
  /** Quantas pessoas ou equipes competem */
  total: number;
}

const GROUPS: { title: string; has: (row: Row) => boolean }[] = [
  { title: 'Com resultado de todos', has: ({ scored, total }) => scored > 0 && scored === total },
  { title: 'Em andamento', has: ({ scored, total }) => scored > 0 && scored < total },
  { title: 'Sem resultado ainda', has: ({ scored }) => scored === 0 },
];

/** Todas as modalidades, começando pelas que já podem ter premiação */
export function RankingList({ eventId, items }: { eventId: string; items: PlanItem[] }) {
  const [search, setSearch] = useState('');
  const teams = useTeams(eventId);
  // Só de quem é cada nota, sem os valores: as notas do evento inteiro pesariam no celular
  const scored = useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoredModalities(eventId), refetchInterval: 30_000 });
  const query = {
    data: teams.data && scored.data && { teams: teams.data, modalities: scored.data },
    isError: teams.isError || scored.isError,
    refetch: () => { if (teams.isError) teams.refetch(); if (scored.isError) scored.refetch(); },
  };
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">Classificação</h1>
        <p>Escolha a prova para ver quem ganhou. Só a organização vê.</p>
      </div>
      <QuerySection query={query} errorMessage="Não foi possível carregar os resultados">
        {data => {
          const rows = items
            .map(item => toRow(item, data.teams, data.modalities.get(item.modalityId)?.targets ?? new Set()))
            .filter(({ name }) => matchesSearch(name, search));
          if (items.length === 0) return <EmptyState title="Este evento ainda não tem modalidades" />;
          return (
            <>
              {items.length > SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
              {rows.length === 0 && <p className="py-6 text-center">Nenhuma modalidade com este nome.</p>}
              {GROUPS.map(({ title, has }) => ({ title, own: rows.filter(has) })).filter(({ own }) => own.length > 0).map(({ title, own }) => (
                <section key={title} aria-label={title} className="space-y-2">
                  <h2 className="text-lg font-bold">{title} ({own.length})</h2>
                  <ul className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-2 [&>li:last-child:nth-child(odd)]:md:col-span-2 [&>li]:bg-card">
                    {own.map(row => <li key={row.item.modalityId}><RowLink {...row} /></li>)}
                  </ul>
                </section>
              ))}
            </>
          );
        }}
      </QuerySection>
    </div>
  );
}

function toRow(item: PlanItem, teams: Team[], targets: Set<string>): Row {
  const ids = isTeamModality(item.modality)
    ? teams.filter(({ modalityId }) => modalityId === item.modalityId).map(({ id }) => getTeamKey(id))
    : item.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
  // Nota de quem saiu da modalidade não conta
  return { item, name: getModalityLabel(item.modality), scored: ids.filter(id => targets.has(id)).length, total: ids.length };
}

/** A mesma linha da lista do juiz: a linha inteira é o toque */
function RowLink({ item: { modalityId, modality, fields }, scored, total }: Row) {
  const isTeam = isTeamModality(modality);
  const isPartial = scored > 0 && scored < total;
  return (
    <Link
      to={getRankingPath(modalityId)}
      state={{ isFromApp: true } satisfies RankingLinkState}
      className="flex h-full min-h-20 items-center gap-3 px-3 py-3 transition-colors hover:bg-primary/5 active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <ModalityMini modality={modality} fields={fields} />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block break-words text-lg font-bold leading-6">{modality.nome}</span>
        {modality.categoria && (
          <span className="block w-fit rounded-md bg-accent px-2 font-semibold text-accent-foreground first-letter:uppercase">{modality.categoria}</span>
        )}
        <span className="block text-sm">
          {isPartial ? `${scored} de ${total} com resultado` : total > 0 ? countEntrants(total, isTeam) : isTeam ? 'Nenhuma equipe montada' : 'Ninguém confirmado ainda'}
        </span>
        {isPartial && (
          <span className="block h-2 overflow-hidden rounded-full bg-accent md:max-w-96" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${(scored / total) * 100}%` }} />
          </span>
        )}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
