import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAddTeamMembers } from '@/hooks/useTeams';
import type { ConfirmedAthlete } from '@/lib/api/modalityEnrollments';
import type { Team } from '@/lib/api/teams';
import { PersonChecklist } from '../components/PersonChecklist';

interface AddMembersDialogProps {
  eventId: string;
  team: Team;
  athletes: ConfirmedAthlete[];
  onClose: () => void;
}

export function AddMembersDialog({ eventId, team, athletes, onClose }: AddMembersDialogProps) {
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const add = useAddTeamMembers(team, eventId);

  const people = athletes.map(({ id, name, branchName }) => ({ id, name, detail: branchName }));
  const selectedIds = people.map(({ id }) => id).filter(id => chosenIds.includes(id));

  return (
    <Dialog open onOpenChange={open => { if (!open && !add.isPending) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Colocar na equipe {team.name}</DialogTitle>
          <DialogDescription>Marque quem entra. Aparece aqui quem está confirmado na modalidade e ainda não tem equipe.</DialogDescription>
        </DialogHeader>

        <PersonChecklist people={people} selectedIds={selectedIds} onChange={setChosenIds} />

        <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 border-t bg-background px-6 pb-6 pt-3">
          <Button variant="outline" disabled={add.isPending} onClick={onClose}>Voltar</Button>
          <Button disabled={selectedIds.length === 0 || add.isPending} onClick={() => add.mutate(selectedIds, { onSuccess: onClose })}>
            {add.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {selectedIds.length === 0 ? 'Marque alguém' : selectedIds.length === 1 ? 'Colocar 1 pessoa' : `Colocar ${selectedIds.length} pessoas`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
