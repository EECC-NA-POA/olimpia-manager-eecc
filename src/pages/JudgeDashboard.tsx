import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { AthleteScores } from '@/components/judge/AthleteScores';
import { ModalityPicker } from '@/components/judge/ModalityPicker';
import { QueueNotice } from '@/components/judge/QueueNotice';
import { TeamScores } from '@/components/judge/TeamScores';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel, isTeamModality, useEventModalities } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { ScoreQueueProvider } from '@/hooks/useScoreQueue';
import { useTeams } from '@/hooks/useTeams';

const MODALITY_PARAM = 'modalidade';

export default function JudgeDashboard() {
  return (
    <RequireArea area="juiz">
      <JudgeDashboardContent />
    </RequireArea>
  );
}

function JudgeDashboardContent() {
  const { user, currentEventId } = useAuth();
  // Na URL, o botão voltar do celular volta para a lista de modalidades
  const [params, setParams] = useSearchParams();
  const modalityId = Number(params.get(MODALITY_PARAM));
  const modalities = useEventModalities(currentEventId!);
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, currentEventId);
  const canEdit = !!readOnlyEvent && !readOnlyEvent.isReadOnly;

  useEffect(() => { window.scrollTo(0, 0); }, [modalityId]);

  if (!user || !currentEventId) return null;

  return (
    <ScoreQueueProvider key={`${user.id}:${currentEventId}`} eventId={currentEventId} judgeId={user.id}>
      <div className="space-y-4 md:space-y-6 md:p-6">
        <h1 className="text-xl font-bold sm:text-2xl">Painel do Juiz</h1>
        <QueueNotice />
        {readOnlyEvent?.isReadOnly && <ReadOnlyNotice />}

        <QuerySection query={modalities} errorMessage="Não foi possível carregar as modalidades">
          {data => {
            const modality = data.find(({ id }) => id === modalityId);
            if (!modality) {
              return <ModalityPicker eventId={currentEventId} modalities={data} onChoose={id => setParams({ [MODALITY_PARAM]: id.toString() })} />;
            }
            return (
              <section key={modality.id} className="space-y-4">
                <div className="space-y-2">
                  <Button variant="outline" onClick={() => setParams({})}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Trocar modalidade
                  </Button>
                  <h2 className="break-words text-lg font-semibold">{getModalityLabel(modality)}</h2>
                </div>
                {isTeamModality(modality) ? (
                  <ModalityTeams eventId={currentEventId} judgeId={user.id} modality={modality} canEdit={canEdit} />
                ) : (
                  <AthleteScores
                    eventId={currentEventId}
                    judgeId={user.id}
                    modalityId={modality.id}
                    modalityName={getModalityLabel(modality)}
                    canEdit={canEdit}
                  />
                )}
              </section>
            );
          }}
        </QuerySection>
      </div>
    </ScoreQueueProvider>
  );
}

function ModalityTeams({ eventId, judgeId, modality, canEdit }: { eventId: string; judgeId: string; modality: EventModality; canEdit: boolean }) {
  const teams = useTeams(eventId);

  return (
    <QuerySection query={teams} errorMessage="Não foi possível carregar as equipes">
      {data => {
        const modalityTeams = data.filter(team => team.modalityId === modality.id);
        return modalityTeams.length === 0 ? (
          <EmptyState title="Nenhuma equipe nesta modalidade" description="A organização ou a delegação precisa montar as equipes antes." />
        ) : (
          <TeamScores eventId={eventId} judgeId={judgeId} modalityId={modality.id} teams={modalityTeams} canEdit={canEdit} />
        );
      }}
    </QuerySection>
  );
}
