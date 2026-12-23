import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { DefaultScores, type DefaultScoresProps } from '@/components/judge/DefaultScores';
import { FinishNotice } from '@/components/judge/finish/FinishNotice';
import { LAUNCHERS } from '@/components/judge/launchers';
import { ModalityPicker } from '@/components/judge/ModalityPicker';
import { QueueNotice } from '@/components/judge/QueueNotice';
import { RunningNotice } from '@/components/judge/race/RunningNotice';
import { ScoringData } from '@/components/judge/ScoringData';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { RefreshPauseContext, useAutoRefresh } from '@/hooks/useAutoRefresh';
import { useEntrants } from '@/hooks/useEntrants';
import { getModalityLabel, isTeamModality, useEventModalities } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { ScoreQueueProvider } from '@/hooks/useScoreQueue';
import { useScores, useScoringModel } from '@/hooks/useScoring';
import { getRulesKind } from '@/lib/scoringTemplates';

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
  const { state } = useLocation();
  const navigate = useNavigate();
  const modalityId = Number(params.get(MODALITY_PARAM));
  const modalities = useEventModalities(currentEventId!);
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, currentEventId);
  const canEdit = !!readOnlyEvent && !readOnlyEvent.isReadOnly;

  useEffect(() => { window.scrollTo(0, 0); }, [modalityId]);

  if (!user || !currentEventId) return null;

  const choose = (id: number) => setParams({ [MODALITY_PARAM]: id.toString() }, { state: { fromList: true } });
  /** Volta de verdade: empilhar a lista faria o voltar do celular passar de novo por cada modalidade aberta */
  const leave = () => state?.fromList ? navigate(-1) : setParams({}, { replace: true });

  return (
    <ScoreQueueProvider key={`${user.id}:${currentEventId}`} eventId={currentEventId} judgeId={user.id}>
      <div className="space-y-4 md:space-y-6">
        <QueueNotice />
        {readOnlyEvent?.isReadOnly && <ReadOnlyNotice />}

        <QuerySection query={modalities} errorMessage="Não foi possível carregar as modalidades">
          {data => {
            const modality = data.find(({ id }) => id === modalityId);
            if (!modality) {
              return (
                <>
                  <RunningNotice eventId={currentEventId} judgeId={user.id} modalities={data} />
                  <FinishNotice judgeId={user.id} modalities={data} />
                  <ModalityPicker eventId={currentEventId} judgeId={user.id} modalities={data} onChoose={choose} />
                </>
              );
            }
            return (
              <section key={modality.id} className="space-y-4">
                <div className="space-y-2">
                  <Button variant="outline" onClick={leave}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Trocar modalidade
                  </Button>
                  <h1 className="break-words font-display text-3xl font-semibold leading-none text-olimpics-green-deep">{getModalityLabel(modality)}</h1>
                </div>
                <ModalityScores eventId={currentEventId} judgeId={user.id} modality={modality} canEdit={canEdit} />
              </section>
            );
          }}
        </QuerySection>
      </div>
    </ScoreQueueProvider>
  );
}

/** A tela própria do jeito de ganhar desta modalidade ou, sem uma, a que serve para todas */
function ModalityScores(props: DefaultScoresProps) {
  const { eventId, modality } = props;
  // Outro juiz lança e a organização muda a montagem com esta tela aberta
  const { refetchInterval, setPauses } = useAutoRefresh();
  const model = useScoringModel(modality.id, refetchInterval);
  useScores(eventId, modality.id, refetchInterval);
  const entrants = useEntrants(eventId, modality, refetchInterval);
  const kind = model.data && getRulesKind(model.data.fields);
  const Launcher = kind && LAUNCHERS[kind];

  return (
    <RefreshPauseContext.Provider value={setPauses}>
      {/* Sem ninguém para lançar, a tela de todas já diz o que falta */}
      {!Launcher || entrants.data?.length === 0 ? <DefaultScores {...props} /> : (
        <QuerySection query={entrants} errorMessage={isTeamModality(modality) ? 'Não foi possível carregar as equipes' : 'Não foi possível carregar os atletas'}>
          {people => (
            <ScoringData eventId={eventId} modalityId={modality.id}>
              {context => <Launcher {...props} context={context} entrants={people} />}
            </ScoringData>
          )}
        </QuerySection>
      )}
    </RefreshPauseContext.Provider>
  );
}
