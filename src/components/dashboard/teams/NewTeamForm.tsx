import { type FormEvent, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useCreateTeam } from '@/hooks/useTeams';

export function NewTeamForm({ eventId, modalityId }: { eventId: string; modalityId: number }) {
  const id = useId();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const create = useCreateTeam();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !user || create.isPending) return;
    create.mutate({ name: name.trim(), eventId, modalityId, userId: user.id }, { onSuccess: () => setName('') });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-2">
      <Label htmlFor={id}>Nova equipe</Label>
      <div className="flex gap-2">
        <Input id={id} placeholder="Nome da equipe" value={name} onChange={event => setName(event.target.value)} />
        <Button type="submit" disabled={!name.trim() || create.isPending}>
          {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Criar
        </Button>
      </div>
    </form>
  );
}
