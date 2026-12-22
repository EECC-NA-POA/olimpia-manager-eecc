
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SectionTabs, type Section } from '@/components/ui/section-tabs';
import { Button } from '@/components/ui/button';
import { Calendar, FileText, Users, BookOpen, Settings, UserCheck, CalendarIcon, Library } from 'lucide-react';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useEventData } from '@/hooks/useEventData';
import { EventBasicInfo } from '@/components/event-management/EventBasicInfo';
import { EventBranchesSection } from '@/components/event-management/EventBranchesSection';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { EventModalitiesSection } from '@/components/event-management/EventModalitiesSection';
import { EventRegulationsSection } from '@/components/event-management/EventRegulationsSection';
import { ModeloConfigurationSection } from '@/components/event-management/modelo-configuration/ModeloConfigurationSection';
import { EventProfilesSection } from '@/components/event-management/EventProfilesSection';
import { EventAdministrationSection } from '@/components/event-management/EventAdministrationSection';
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
  const [activeTab, setActiveTab] = useState('basic-info');
  const { data: eventData, isLoading: isLoadingEvent, refetch } = useEventData(currentEventId);
  
  // Loading state
  if (isLoadingEvent) {
    return <LoadingState />;
  }

  // If no event data is found
  if (!eventData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              Não foi possível carregar as informações do evento.
            </p>
            <div className="flex justify-center mt-4">
              <Button onClick={() => refetch()}>Tentar novamente</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sections: Section[] = [
    { value: 'basic-info', label: 'Informações Básicas', icon: FileText, content: <EventBasicInfo eventId={currentEventId} eventData={eventData} onUpdate={refetch} /> },
    { value: 'profiles', label: 'Perfis e Taxas', icon: UserCheck, content: <EventProfilesSection eventId={currentEventId} /> },
    { value: 'branches', label: 'Filiais Vinculadas', icon: Users, content: <EventBranchesSection eventId={currentEventId} /> },
    { value: 'regulations', label: 'Regulamento', icon: BookOpen, content: <EventRegulationsSection eventId={currentEventId} /> },
    { value: 'schedule', label: 'Cronograma', icon: CalendarIcon, content: <ScheduleSection eventId={currentEventId} canEdit /> },
    { value: 'modalities', label: 'Regras de Modalidades', icon: Calendar, content: <EventModalitiesSection eventId={currentEventId} /> },
    { value: 'modelo-configuration', label: 'Configuração de Modelos', icon: Settings, content: <ModeloConfigurationSection eventId={currentEventId} /> },
    { value: 'documentations', label: 'Documentações', icon: Library, content: <EventDocumentationsSection /> },
  ];

  return (
    <div className="md:pb-6">
      <div className="max-w-full space-y-4 sm:space-y-6 md:px-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-olimpics-text">
            Administração
          </h1>
        </div>

        <Card className="border-olimpics-green-primary/20">
          <CardHeader className="bg-olimpics-green-primary/5 px-3 sm:px-6 py-3 sm:py-6">
            <CardTitle className="text-olimpics-green-primary text-base sm:text-lg md:text-xl line-clamp-2">
              {eventData.nome}
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-4 sm:pt-6 px-3 sm:px-6">
            <SectionTabs
              sections={sections}
              value={activeTab}
              onValueChange={setActiveTab}
              listClassName="mb-2 grid w-full grid-cols-4"
              triggerClassName="gap-1"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
