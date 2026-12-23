import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { CreateNotificationDialog } from './CreateNotificationDialog';
import { NotificationsList } from './NotificationsList';

interface NotificationManagerProps {
  eventId: string;
  userId: string;
  userBranchIds?: string[];
  isRepresentanteDelegacao?: boolean;
  isOrganizer?: boolean;
  isDelegationDashboard?: boolean;
}

export function NotificationManager({
  eventId,
  userId,
  userBranchIds,
  isRepresentanteDelegacao = false,
  isOrganizer = false,
  isDelegationDashboard = false
}: NotificationManagerProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  return (
    <>
      <PageActions>
        <Button size="lg" onClick={() => setIsCreateDialogOpen(true)}>
          <Plus />
          Novo aviso
        </Button>
      </PageActions>

      <NotificationsList eventId={eventId} userId={userId} isDelegationDashboard={isDelegationDashboard} />

      <CreateNotificationDialog
        eventId={eventId}
        userId={userId}
        userBranchIds={userBranchIds}
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        isRepresentanteDelegacao={isRepresentanteDelegacao}
        isOrganizer={isOrganizer}
      />
    </>
  );
}
