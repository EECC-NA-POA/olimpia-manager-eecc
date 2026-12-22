import { useState } from 'react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchData } from '@/hooks/dashboard/useBranchData';
import { CreateEventForm } from './components/CreateEventForm';
import { EventCreated } from './components/EventCreated';
import type { CreatedEvent } from './services/eventCreationService';

export function CreateEventDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { branches, isLoading, refetch } = useBranchData();
  const [isSaving, setIsSaving] = useState(false);
  const [created, setCreated] = useState<CreatedEvent | null>(null);
  // Toque fora da janela apagaria o que já foi preenchido
  const keepOpen = (event: { preventDefault: () => void }) => { if (!created) event.preventDefault(); };

  return (
    <Dialog open onOpenChange={open => { if (!open && !isSaving) onClose(); }}>
      <DialogContent className="sm:max-w-2xl" onInteractOutside={keepOpen} onEscapeKeyDown={keepOpen}>
        <DialogHeader className="text-left max-sm:pl-0">
          <DialogTitle>{created ? 'Evento criado' : 'Criar evento'}</DialogTitle>
          <DialogDescription className="text-base">
            {created ? 'A página dele já existe. Mande para os atletas.' : 'Com estas respostas o evento já nasce com uma página para compartilhar.'}
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <EventCreated created={created} onClose={onClose} />
        ) : isLoading ? (
          <LoadingState />
        ) : !branches ? (
          <ErrorState compact onRetry={() => refetch()} message="Não conseguimos carregar as sedes" />
        ) : (
          <CreateEventForm
            branches={branches}
            ownBranch={branches.find(branch => branch.id === user?.filial_id)}
            isSaving={isSaving}
            onSavingChange={setIsSaving}
            onCreated={setCreated}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
