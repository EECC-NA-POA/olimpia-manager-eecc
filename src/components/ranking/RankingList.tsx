import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityGroup, ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useKeptSearch } from '@/hooks/useKeptSearch';
import type { PlanItem } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { fetchScoredModalities, getTeamKey } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { countEntrants } from '@/lib/planText';
import { getRulesKind } from '@/lib/scoringTemplates';
import { keepNumbersTogether, matchesSearch } from '@/lib/text';
import { getRankingPath, type RankingLinkState } from './rankingPath';
import { bit, t } from '@/i18n/t';

const SEARCH_FROM = 8;

interface Row {
  item: PlanItem;
  name: string;
  scored: number;
  /** Quantas pessoas ou equipes competem */
  total: number;
  /** Aqui só se sabe quem tem nota. No jogo, isso não diz que acabou. No xadrez, a mesa mostrada já é uma nota. */
  tournament?: 'games' | 'chess';
}

const isOpen = ({ scored, total, tournament }: Row) => scored > 0 && (scored < total || !!tournament);
const GROUPS: { title: string; has: (row: Row) => boolean }[] = [
  { title: t('Com resultado de todos'), has: row => row.scored > 0 && !isOpen(row) },
  { title: t('Em andamento'), has: isOpen },
  { title: t('Esperando resultado'), has: ({ scored }) => scored === 0 },
];

/** Todas as modalidades, começando pelas que já podem ter premiação */
export function RankingList({ eventId, items }: { eventId: string; items: PlanItem[] }) {
  const [search, setSearch] = useKeptSearch();
  const teams = useTeams(eventId);
  // Só de quem é cada nota, sem os valores: as notas do evento inteiro pesariam no celular
  const scored = useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoredModalities(eventId), refetchInterval: 30_000 });
  const query = {
    data: teams.data && scored.data && { teams: teams.data, modalities: scored.data },
    isError: teams.isError || scored.isError,
    fetchStatus: teams.data ? scored.fetchStatus : teams.fetchStatus,
    refetch: () => { if (teams.isError) teams.refetch(); if (scored.isError) scored.refetch(); },
  };
  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar os resultados')}>
      {data => {
        const all = items
          .map(item => toRow(item, data.teams, data.modalities.get(item.modalityId)?.targets ?? new Set()))
          .filter(({ item, scored }) => scored > 0 || !isCancelledModality(item.modality));
        const rows = all.filter(({ name }) => matchesSearch(name, search));
        if (all.length === 0) return <EmptyState title={t('Este evento ainda não tem modalidades')} />;
        return (
          <div className="space-y-6">
            {all.length > SEARCH_FROM && <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />}
            {rows.length === 0 && <p className="py-6 text-center">{t('Nenhuma modalidade com este nome.')}</p>}
            {GROUPS.map(({ title, has }) => ({ title, own: rows.filter(has) })).filter(({ own }) => own.length > 0).map(({ title, own }) => (
              <ModalityGroup key={title} title={title} count={own.length}>
                {own.map(row => <RankingRow key={row.item.modalityId} {...row} />)}
              </ModalityGroup>
            ))}
          </div>
        );
      }}
    </QuerySection>
  );
}

function toRow(item: PlanItem, teams: Team[], targets: Set<string>): Row {
  const ids = isTeamModality(item.modality)
    ? teams.filter(({ modalityId, members }) => modalityId === item.modalityId && members.length > 0).map(({ id }) => getTeamKey(id))
    : item.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
  const kind = getRulesKind(item.fields);
  return {
    item, name: getModalityLabel(item.modality), total: ids.length,
    // Nota de quem saiu da modalidade não conta
    scored: ids.filter(id => targets.has(id)).length,
    tournament: kind === 'games' || kind === 'chess' ? kind : undefined,
  };
}

function describeRow(row: Row) {
  const { item, scored, total, tournament } = row;
  const isTeam = isTeamModality(item.modality);
  if (total === 0) return isTeam ? t('Nenhuma equipe montada') : t('Ninguém confirmado ainda');
  if (!isOpen(row) || tournament === 'chess') return countEntrants(total, isTeam);
  return t`${scored} de ${total} ${tournament ? bit`já competiram` : bit`com resultado`}`;
}

function RankingRow(row: Row) {
  const { item: { modalityId, modality, fields }, scored, total, tournament } = row;
  return (
    <ModalityRow modality={modality} fields={fields} to={getRankingPath(modalityId)} state={{ isFromApp: true } satisfies RankingLinkState} isCompact detail={keepNumbersTogether(describeRow(row))}>
      {!tournament && isOpen(row) && (
        <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-accent md:max-w-96" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(scored / total) * 100}%` }} />
        </span>
      )}
    </ModalityRow>
  );
}
