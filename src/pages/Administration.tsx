import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useEventData } from '@/hooks/useEventData';
import { EventBasicInfo } from '@/components/event-management/EventBasicInfo';
import { EventBranchesSection } from '@/components/event-management/EventBranchesSection';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { EventModalitiesSection, NEW_MODALITY_PARAM, NewModality } from '@/components/event-management/EventModalitiesSection';
import { EventRegulationsSection, REGULATION_PARAM, RegulationEditor } from '@/components/event-management/EventRegulationsSection';
import { ScoringRulesSection } from '@/components/event-management/scoring-rules/ScoringRulesSection';
import { ScoringSetup } from '@/components/event-management/scoring-rules/ScoringSetup';
import { MODALITY_PARAM, SCORING_SECTION } from '@/components/event-management/scoring-rules/setupLink';
import { EventProfilesSection } from '@/components/event-management/event-profiles/EventProfilesSection';
import { EventDocumentationsSection } from '@/components/event-management/EventDocumentationsSection';
import { useSection } from '@/components/navigation/useSection';
import type { Event } from '@/lib/types/database';
import { t } from '@/i18n/t';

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
  const setupModalityId = Number(params.get(MODALITY_PARAM));
  const { data: event, isLoading, refetch } = useEventData(currentEventId);

  if (isLoading) return <LoadingState />;
  if (!event) return <ErrorState message={t('Não foi possível carregar o evento')} onRetry={() => refetch()} />;

  // Perguntas em tela cheia
  if (setupModalityId) return <ScoringSetup key={setupModalityId} eventId={event.id} modalityId={setupModalityId} />;
  if (params.has(NEW_MODALITY_PARAM)) return <NewModality eventId={event.id} />;
  if (params.has(REGULATION_PARAM)) return <RegulationEditor eventId={event.id} />;

  return (
    <div className="space-y-4">
      {['encerrado', 'encerrado_oculto'].includes(event.status_evento) && (
        <p className="rounded-lg bg-amber-100 p-3 text-base text-amber-950">
          {t('Este evento está encerrado. O que você mudar aqui ainda aparece para os atletas.')}
        </p>
      )}
      <ActiveSection event={event} />
    </div>
  );
}

function ActiveSection({ event }: { event: Event }) {
  const section = useSection();
  switch (section) {
    case 'basic-info': return <EventBasicInfo eventData={event} />;
    case 'profiles': return <EventProfilesSection eventId={event.id} />;
    case 'branches': return <EventBranchesSection eventId={event.id} />;
    case 'regulations': return <EventRegulationsSection eventId={event.id} />;
    case 'schedule': return <ScheduleSection eventId={event.id} canEdit />;
    case 'modalities': return <EventModalitiesSection eventId={event.id} />;
    case SCORING_SECTION: return <ScoringRulesSection eventId={event.id} />;
    case 'documentations': return <EventDocumentationsSection />;
    // Está no menu (tasks.ts) e ninguém fez a tela: melhor o aviso de erro do que uma tela em branco
    default: throw new Error(t`Seção sem tela: ${section}`);
  }
}
