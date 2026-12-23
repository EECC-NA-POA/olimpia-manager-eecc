
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { SectionTabs, type Section } from '@/components/ui/section-tabs';
import { Calendar, FileText, Users, BookOpen, Settings, UserCheck, CalendarIcon, Library } from 'lucide-react';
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
import { MODALITY_PARAM, SCORING_SECTION, SECTION_PARAM } from '@/components/event-management/scoring-rules/setupLink';
import { EventProfilesSection } from '@/components/event-management/event-profiles/EventProfilesSection';
import { EventDocumentationsSection } from '@/components/event-management/EventDocumentationsSection';

export default function Administration() {
  return (
    <RequireArea area="administracao">
      <AdministrationContent />
    </RequireArea>
  );
}

function AdministrationContent() {
  const { currentEventId } = useAuth();
  // Na URL: recarregar ou voltar não perde a seção
  const [params, setParams] = useSearchParams();
  const setupModalityId = Number(params.get(MODALITY_PARAM));
  const { data: eventData, isLoading: isLoadingEvent, refetch } = useEventData(currentEventId);
  
  if (isLoadingEvent) return <LoadingState />;
  if (!eventData) return <ErrorState message="Não foi possível carregar o evento" onRetry={() => refetch()} />;

  // Perguntas em tela cheia, sem o menu das seções em cima
  if (setupModalityId) return <ScoringSetup key={setupModalityId} eventId={eventData.id} modalityId={setupModalityId} />;
  if (params.has(NEW_MODALITY_PARAM)) return <NewModality eventId={eventData.id} />;
  if (params.has(REGULATION_PARAM)) return <RegulationEditor eventId={eventData.id} />;

  const sections: Section[] = [
    { value: 'basic-info', label: 'Informações do evento', icon: FileText, content: <EventBasicInfo eventData={eventData} /> },
    { value: 'profiles', label: 'Taxas e papéis', icon: UserCheck, content: <EventProfilesSection eventId={eventData.id} /> },
    { value: 'branches', label: 'Sedes que participam', icon: Users, content: <EventBranchesSection eventId={eventData.id} /> },
    { value: 'regulations', label: 'Regulamento', icon: BookOpen, content: <EventRegulationsSection eventId={eventData.id} /> },
    { value: 'schedule', label: 'Cronograma', icon: CalendarIcon, content: <ScheduleSection eventId={eventData.id} canEdit /> },
    { value: 'modalities', label: 'Modalidades', icon: Calendar, content: <EventModalitiesSection eventId={eventData.id} /> },
    { value: SCORING_SECTION, label: 'Regras de pontuação', icon: Settings, content: <ScoringRulesSection eventId={eventData.id} /> },
    { value: 'documentations', label: 'Documentações', icon: Library, content: <EventDocumentationsSection /> },
  ];

  const isClosed = ['encerrado', 'encerrado_oculto'].includes(eventData.status_evento);
  const requestedSection = params.get(SECTION_PARAM);
  const activeTab = sections.some(({ value }) => value === requestedSection) ? requestedSection! : 'basic-info';

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4 md:pb-6">
      <h1 className="font-display text-3xl font-bold">Administração</h1>
      {isClosed && (
        <p className="rounded-lg bg-amber-100 p-3 text-base text-amber-950">
          Este evento está encerrado. O que você mudar aqui ainda aparece para os atletas.
        </p>
      )}
      <SectionTabs
        sections={sections}
        value={activeTab}
        onValueChange={section => setParams({ [SECTION_PARAM]: section }, { replace: true })}
        listClassName="mb-2 grid w-full grid-cols-4"
        triggerClassName="gap-1"
      />
    </div>
  );
}
