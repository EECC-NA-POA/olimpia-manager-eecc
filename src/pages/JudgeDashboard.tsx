
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScoresTab } from '@/components/judge/tabs/ScoresTab';
import { CleanTeamsTab } from '@/components/judge/tabs/CleanTeamsTab';
import { useIsMobile } from '@/hooks/use-mobile';

export default function JudgeDashboard() {
  return (
    <RequireArea area="juiz">
      <JudgeDashboardContent />
    </RequireArea>
  );
}

function JudgeDashboardContent() {
  const { user, currentEventId } = useAuth();
  const [activeTab, setActiveTab] = useState('scores');
  const isMobile = useIsMobile();

  if (!user) return null;

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <h1 className="text-xl sm:text-2xl font-bold">Painel do Juiz</h1>
      
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className={`grid grid-cols-2 w-full ${isMobile ? 'h-12' : 'max-w-md h-10'}`}>
          <TabsTrigger 
            value="scores" 
            className={`${isMobile ? 'text-xs px-2' : 'text-sm px-4'}`}
          >
            {isMobile ? 'Pontuações' : 'Pontuações Individuais'}
          </TabsTrigger>
          <TabsTrigger 
            value="teams"
            className={`${isMobile ? 'text-xs px-2' : 'text-sm px-4'}`}
          >
            Equipes
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="scores" className="mt-4 sm:mt-6">
          <ScoresTab userId={user.id} eventId={currentEventId} />
        </TabsContent>
        
        <TabsContent value="teams" className="mt-4 sm:mt-6">
          <CleanTeamsTab userId={user.id} eventId={currentEventId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
