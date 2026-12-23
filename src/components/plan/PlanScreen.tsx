import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { MODALITY_PARAM } from '@/components/dashboard/teams/ManageTeams';
import { getSetupSearch } from '@/components/event-management/scoring-rules/setupLink';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { useAutoRefresh } from '@/hooks/useAutoRefresh';
import { useEntrants } from '@/hooks/useEntrants';
import { isTeamModality } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useJudgeCounts, useScores } from '@/hooks/useScoring';
import { AREAS, canAccessArea } from '@/lib/access/roles';
import { isPendingEnrollment } from '@/lib/athleteStatus';
import { parseDateOnly } from '@/lib/dates';
import { countNoun } from '@/lib/planText';
import { getRulesKind } from '@/lib/scoringTemplates';
import { OrganizerLink } from './OrganizerLink';
import { PlanHeader } from './PlanHeader';
import { getPlanner } from './planners';

interface PlanScreenProps {
  eventId: string;
  item: PlanItem;
  onBack: () => void;
}

/** Uma prova: quem compete, onde cada um vai e as notas que já saíram */
export function PlanScreen({ eventId, item: { modality, modelId, fields, enrollments }, onBack }: PlanScreenProps) {
  const { user } = useAuth();
  const entrants = useEntrants(eventId, modality);
  const { refetchInterval } = useAutoRefresh();
  const scores = useScores(eventId, modality.id, refetchInterval);
  const readOnly = useReadOnlyEvent(user?.id, eventId);
  const { activeEvent } = useActiveEvent();
  const start = parseDateOnly(activeEvent?.data_inicio_evento);
  // No evento sem nota nenhuma, ou com a nota sem os valores, a tela não tem como saber quem já competiu
  const { data: judges } = useJudgeCounts(eventId, scores.data?.length === 0 && !!start && start <= new Date());
  const isBlind = scores.data?.length === 0 && !!judges && (judges.size === 0 || judges.has(modality.id));
  const query = {
    data: entrants.data && scores.data && readOnly.data && { entrants: entrants.data, scores: scores.data, canEdit: !readOnly.data.isReadOnly },
    isError: entrants.isError || scores.isError || readOnly.isError,
    fetchStatus: [entrants, scores, readOnly].find(({ data }) => !data)?.fetchStatus,
    refetch: () => [entrants, scores, readOnly].forEach(({ isError, refetch }) => { if (isError) refetch(); }),
  };

  const Planner = getPlanner(fields);
  const header = <PlanHeader modality={modality} onBack={onBack} />;

  if (!Planner || modelId === null) {
    const canSetUp = canAccessArea(user, 'administracao');
    // Jogo com regra de antes: o juiz ainda anota só um número no fim
    const isOldGame = getRulesKind(fields) === 'games';
    return (
      <>
        {header}
        <EmptyState
          title={isOldGame ? 'Faltam respostas novas nas regras' : 'Antes, as regras desta prova'}
          description={isOldGame
            ? `As regras deste jogo são de antes, e nelas o juiz só anota um número no fim. ${canSetUp ? 'Responda' : 'Quem administra o evento precisa responder'} as perguntas novas, e os jogos se montam aqui.`
            : canSetUp ? 'São poucas perguntas. Com elas, o desenho da prova aparece aqui.' : 'Quem administra o evento responde as perguntas da pontuação. Com elas, o desenho da prova aparece aqui.'}
          action={canSetUp && <Button asChild size="lg" className="text-base"><Link to={`${AREAS.administracao.path}${getSetupSearch(modality.id)}`}>Responder as perguntas</Link></Button>}
        />
      </>
    );
  }

  return (
    <>
      {/* Com alguém para pôr no lugar, o cabeçalho é o da tela de montar */}
      {!query.data?.entrants.length && header}
      <QuerySection query={query} errorMessage="Não foi possível carregar quem compete nesta prova">
        {data => {
          if (data.entrants.length === 0) {
            const waiting = enrollments.filter(({ status }) => isPendingEnrollment(status)).length;
            return isTeamModality(modality) ? (
              <EmptyState
                title="Nenhuma equipe montada"
                description="As equipes desta prova aparecem aqui assim que forem montadas."
                action={<OrganizerLink section="teams" params={{ [MODALITY_PARAM]: String(modality.id) }} size="lg" className="text-base">Montar as equipes</OrganizerLink>}
              />
            ) : (
              <EmptyState
                title="Ninguém confirmado ainda"
                description={waiting > 0 ? `Há ${countNoun(waiting, { one: 'inscrição', many: 'inscrições' })} esperando aprovação.` : 'As pessoas aparecem aqui quando a inscrição delas for confirmada.'}
                action={waiting > 0 && <OrganizerLink section="enrollments" size="lg" className="text-base">Aprovar inscrições</OrganizerLink>}
              />
            );
          }
          return (
            <div className="space-y-4">
              {!data.canEdit && <ReadOnlyNotice />}
              {data.canEdit && isBlind && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Nenhuma nota desta prova chegou aqui. Se ela já começou, fale com o juiz antes de mudar alguém de lugar.</p>
              )}
              <Planner eventId={eventId} modality={modality} modelId={modelId} fields={fields} onBack={onBack} {...data} />
            </div>
          );
        }}
      </QuerySection>
    </>
  );
}
