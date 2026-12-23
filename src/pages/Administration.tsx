import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useEventData } from '@/hooks/useEventData';
import { EventBasicInfo } from '@/components/event-management/EventBasicInfo';
import { EventBranchesSection } from '@/components/event-management/EventBranchesSection';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { EventModalitiesSection } from '@/components/event-management/EventModalitiesSection';
import { EventRegulationsSection } from '@/components/event-management/EventRegulationsSection';
import { ScoringRulesSection } from '@/components/event-management/scoring-rules/ScoringRulesSection';
import { ScoringSetup } from '@/components/event-management/scoring-rules/ScoringSetup';
import { MODALITY_PARAM, SCORING_SECTION } from '@/components/event-management/scoring-rules/setupLink';
import { EventProfilesSection } from '@/components/event-management/EventProfilesSection';
import { EventDocumentationsSection } from '@/components/event-management/EventDocumentationsSection';
import { useSection } from '@/components/navigation/useSection';

export default function Administration() {
  return (
    <RequireArea area="administracao">
      <AdministrationContent />
    </RequireArea>
  );
}

function AdministrationContent() {
  const { currentEventId } = useAuth();
  const [params] = useSearchParams();
  const section = useSection();
  const setupModalityId = Number(params.get(MODALITY_PARAM));
  const { data: eventData, isLoading, refetch } = useEventData(currentEventId);

  if (isLoading) return <LoadingState />;
  if (!eventData) return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar as informações do evento" />;

  // Perguntas em tela cheia
  if (setupModalityId) return <ScoringSetup key={setupModalityId} eventId={currentEventId} modalityId={setupModalityId} />;

  switch (section) {
    case 'basic-info': return <EventBasicInfo eventData={eventData} />;
    case 'profiles': return <EventProfilesSection eventId={currentEventId} />;
    case 'branches': return <EventBranchesSection eventId={currentEventId} />;
    case 'regulations': return <EventRegulationsSection eventId={currentEventId} />;
    case 'schedule': return <ScheduleSection eventId={currentEventId} canEdit />;
    case 'modalities': return <EventModalitiesSection eventId={currentEventId} />;
    case SCORING_SECTION: return <ScoringRulesSection eventId={currentEventId} />;
    case 'documentations': return <EventDocumentationsSection />;
    default: return null;
  }
}
