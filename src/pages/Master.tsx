import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SectionTabs, type Section } from '@/components/ui/section-tabs';
import { Shield, UserPlus, Crown } from 'lucide-react';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { useEventData } from '@/hooks/useEventData';
import { UserProfilesManagementSection } from '@/components/event-management/user-profiles/UserProfilesManagementSection';
import { UserManagementSection } from '@/components/administration/user-management/UserManagementSection';
import { Button } from '@/components/ui/button';

export default function Master() {
  return (
    <RequireArea area="master">
      <MasterContent />
    </RequireArea>
  );
}

function MasterContent() {
  const { currentEventId } = useAuth();
  const [activeTab, setActiveTab] = useState('user-profiles');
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
    { value: 'user-profiles', label: 'Gerenciar Perfis de Usuários', icon: Shield, content: <UserProfilesManagementSection eventId={currentEventId || ''} /> },
    { value: 'user-management', label: 'Gestão de Usuários', icon: UserPlus, content: <UserManagementSection eventId={currentEventId || ''} /> },
  ];

  return (
    <div className="md:pb-6">
      <div className="max-w-full space-y-4 sm:space-y-6 md:px-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <Crown className="h-8 w-8 text-yellow-500" />
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-olimpics-text">
              Master
            </h1>
          </div>
        </div>

        <Card className="border-yellow-500/20">
          <CardHeader className="bg-yellow-500/5 px-3 sm:px-6 py-3 sm:py-6">
            <CardTitle className="text-amber-700 dark:text-yellow-500 text-base sm:text-lg md:text-xl line-clamp-2">
              {eventData.nome}
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-4 sm:pt-6 px-3 sm:px-6">
            <SectionTabs
              sections={sections}
              value={activeTab}
              onValueChange={setActiveTab}
              listClassName="mb-2 grid w-full grid-cols-2"
              triggerClassName="gap-1 data-[state=active]:border-yellow-500"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
