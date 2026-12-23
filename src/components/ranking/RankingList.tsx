import { useQuery } from '@tanstack/react-query';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PlanCards, type PlanCardData } from '@/components/plan/PlanCards';
import { getRankingPath } from '@/components/plan/planLinks';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import { fetchScoredModalities, getTeamKey } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { countEntrants } from '@/lib/planText';

/** Todas as modalidades, começando pelas que já podem ter premiação */
export function RankingList({ eventId, items, teams }: { eventId: string; items: PlanItem[]; teams: Team[] }) {
  // Só de quem é cada nota, sem os valores: as notas do evento inteiro pesariam no celular
  const scored = useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoredModalities(eventId), refetchInterval: 30_000 });
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">Classificação</h1>
        <p>Escolha a prova para ver quem ganhou. Só a organização vê.</p>
      </div>
      <QuerySection query={scored} errorMessage="Não foi possível carregar os resultados">
        {modalities => {
          const cards = items.map(item => describe(item, teams, modalities.get(item.modalityId)?.targets ?? new Set()));
          const list = (isInGroup: (card: ScoredCard) => boolean) => cards.filter(isInGroup);
          return (
            <PlanCards
              getPath={getRankingPath}
              groups={[
                { title: 'Com resultado de todos', cards: list(({ scored: count, total }) => count > 0 && count === total) },
                { title: 'Em andamento', cards: list(({ scored: count, total }) => count > 0 && count < total) },
                { title: 'Sem resultado ainda', cards: list(({ scored: count }) => count === 0) },
              ]}
              emptyText="As modalidades do evento aparecem aqui."
            />
          );
        }}
      </QuerySection>
    </div>
  );
}

interface ScoredCard extends PlanCardData {
  scored: number;
  total: number;
}

function describe(item: PlanItem, teams: Team[], targets: Set<string>): ScoredCard {
  const isTeam = isTeamModality(item.modality);
  const ids = isTeam
    ? teams.filter(({ modalityId }) => modalityId === item.modalityId).map(({ id }) => getTeamKey(id))
    : item.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
  // Nota de quem saiu da modalidade não conta
  const scored = ids.filter(id => targets.has(id)).length;
  const total = ids.length;
  return {
    item, scored, total,
    name: getModalityLabel(item.modality),
    text: scored > 0 && scored < total ? `${scored} de ${total} com resultado` : total > 0 ? countEntrants(total, isTeam) : isTeam ? 'Nenhuma equipe montada' : 'Ninguém confirmado ainda',
  };
}
