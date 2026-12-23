import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { UsersList } from './UsersList';
import { CreateUserDialog } from './CreateUserDialog';

export function UserManagementSection({ eventId }: { eventId: string }) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  return (
    <>
      <PageActions>
        <Button size="lg" onClick={() => setIsCreateDialogOpen(true)}>
          <Plus />
          Criar usuário
        </Button>
      </PageActions>
      <UsersList eventId={eventId} />
      <CreateUserDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} />
    </>
  );
}
