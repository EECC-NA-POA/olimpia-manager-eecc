import { useSearchParams } from 'react-router-dom';
import { Shield, UserPlus } from 'lucide-react';
import { UserManagementSection } from '@/components/administration/user-management/UserManagementSection';
import { RequireArea } from '@/components/auth/RequireArea';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { SECTION_PARAM } from '@/components/event-management/scoring-rules/setupLink';
import { EventRolesSection } from '@/components/master/EventRolesSection';
import { SectionTabs, type Section } from '@/components/ui/section-tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useEventData } from '@/hooks/useEventData';

export default function Master() {
  return (
    <RequireArea area="master">
      <MasterContent />
    </RequireArea>
  );
}

function MasterContent() {
  const { currentEventId } = useAuth();
  // Na URL: recarregar ou voltar não perde a seção
  const [params, setParams] = useSearchParams();
  const { data: eventData, isLoading, refetch } = useEventData(currentEventId);

  if (isLoading) return <LoadingState />;
  if (!eventData) return <ErrorState onRetry={refetch} message="Não foi possível carregar o evento" />;

  const sections: Section[] = [
    { value: 'papeis', label: 'Papéis no evento', icon: Shield, content: <EventRolesSection eventId={eventData.id} /> },
    { value: 'contas', label: 'Contas', icon: UserPlus, content: <UserManagementSection eventId={eventData.id} /> },
  ];
  const requestedSection = params.get(SECTION_PARAM);
  const activeSection = sections.some(({ value }) => value === requestedSection) ? requestedSection! : 'papeis';

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4 md:pb-6">
      <h1 className="font-display text-3xl font-bold uppercase">Master</h1>
      <SectionTabs
        sections={sections}
        value={activeSection}
        onValueChange={section => setParams({ [SECTION_PARAM]: section }, { replace: true })}
        listClassName="mb-2 grid w-full grid-cols-2"
      />
    </div>
  );
}
