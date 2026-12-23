import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ChoiceList } from '@/components/ui/choice-list';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useHeatModalities } from '@/hooks/useHeats';
import { useTeams } from '@/hooks/useTeams';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { isActiveEnrollment, isConfirmedEnrollment } from '@/lib/athleteStatus';
import { getHeatNumbers, getRunners, getUnplaced, readHeatPlan } from '@/lib/heats';
import { countHeats, countPeople } from './heatText';
import { HeatPlanner } from './HeatPlanner';

export const HEATS_PARAM = 'baterias';

type HeatItem = NonNullable<ReturnType<typeof useHeatModalities>['data']>[number];

/** Montar as baterias de cada prova: quem corre em qual, e em que raia */
export function HeatsSection({ eventId }: { eventId: string }) {
  const panel = useUrlPanel(HEATS_PARAM);
  const heats = useHeatModalities(eventId);
  const teams = useTeams(eventId);
  const query = {
    data: heats.data && teams.data && { heats: heats.data, teams: teams.data },
    isError: heats.isError || teams.isError,
    refetch: () => { if (heats.isError) heats.refetch(); if (teams.isError) teams.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar as baterias">
      {data => {
        const items = data.heats.map(heat => describe(heat, data.teams.filter(team => team.modalityId === heat.modalityId).map(({ id }) => String(id))));
        const chosen = items.find(({ heat }) => String(heat.modalityId) === panel.value);
        if (chosen) {
          return (
            <HeatPlanner
              key={chosen.heat.modalityId}
              eventId={eventId}
              heat={chosen.heat}
              name={chosen.name}
              ids={chosen.ids}
              pendingCount={chosen.pendingCount}
              teams={isTeamModality(chosen.heat.modality) ? data.teams : null}
              onBack={panel.close}
            />
          );
        }
        return (
          <div className="mx-auto max-w-xl space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Baterias</h2>
              <p className="text-muted-foreground">Quem corre em cada bateria e em que raia. O atleta vê o lugar dele no Início.</p>
            </div>
            {items.length === 0 ? (
              <EmptyState
                title="Nenhuma prova com baterias"
                description="As provas aparecem aqui quando a pontuação delas é por tempo, em raias ou em turmas. Quem define é o administrador, em Regras de Pontuação."
              />
            ) : (
              <ChoiceList
                label="Provas"
                // Quem falta montar vem primeiro
                choices={[...items].sort((a, b) => Number(b.needsWork) - Number(a.needsWork)).map(({ heat, name, text }) => ({ value: String(heat.modalityId), label: name, hint: text }))}
                value={null}
                onPick={panel.open}
              />
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

function describe(heat: HeatItem, teamIds: string[]) {
  const isTeam = isTeamModality(heat.modality);
  const ids = isTeam ? teamIds : heat.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
  const pendingCount = isTeam ? 0 : heat.enrollments.filter(({ status }) => isActiveEnrollment(status) && !isConfirmedEnrollment(status)).length;
  const runners = getRunners(readHeatPlan(heat.fields), heat.scores.filter(({ teamId }) => (teamId !== null) === isTeam), ids);
  const heatCount = getHeatNumbers(runners).length;
  const missing = getUnplaced(ids.map(id => ({ id })), runners).length;
  const parts = ids.length === 0 ? [isTeam ? 'Nenhuma equipe montada' : 'Ninguém confirmado ainda']
    : heatCount === 0 ? ['Falta sortear', countPeople(ids.length, isTeam)]
    : [countHeats(heatCount), missing > 0 && `${countPeople(missing, isTeam)} sem bateria`];
  return {
    heat,
    ids: [...new Set(ids)],
    pendingCount,
    name: getModalityLabel(heat.modality),
    needsWork: missing > 0,
    text: [...parts, pendingCount > 0 && `${pendingCount} esperando confirmação`].filter(Boolean).join(', '),
  };
}
