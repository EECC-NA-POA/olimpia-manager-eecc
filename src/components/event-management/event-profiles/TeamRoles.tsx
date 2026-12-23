import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ROLE_HINTS } from '@/lib/access/roleHints';
import { canAccessArea } from '@/lib/access/roles';
import { supabase } from '@/lib/supabase';
import { useProfileTypes } from './hooks/useProfilesData';
import type { Profile, ProfileType } from './types';

interface TeamRolesProps {
  eventId: string;
  /** Todos os papéis do evento, para saber qual falta */
  profiles: Profile[];
  teamProfiles: Profile[];
}

/** Papéis de quem trabalha no evento. Quem dá cada um é o Master. */
export function TeamRoles({ eventId, profiles, teamProfiles }: TeamRolesProps) {
  const { user } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const { data: types = [] } = useProfileTypes();
  const missingTypes = types.filter(({ id }) => !profiles.some(({ perfis_tipo }) => perfis_tipo.id === id));

  return (
    <section aria-labelledby="papeis-da-equipe" className="space-y-3">
      <h2 id="papeis-da-equipe" className="font-display text-2xl font-bold leading-tight">Papéis da equipe</h2>
      <ul className="grid gap-x-8 gap-y-2 text-base md:grid-cols-2">
        {teamProfiles.map(({ id, nome, perfis_tipo }) => (
          <li key={id}><strong>{nome}:</strong> {ROLE_HINTS[perfis_tipo.codigo]?.does}</li>
        ))}
      </ul>
      {canAccessArea(user, 'master') ? (
        <Link to="/master?secao=papeis" className="tap-area inline-block py-2 font-medium text-primary underline">
          Dar um papel a alguém
        </Link>
      ) : (
        <p className="text-base">Quem dá os papéis é o Master.</p>
      )}
      {missingTypes.length > 0 && (
        <div>
          <Button variant="outline" onClick={() => setIsAdding(true)}>Adicionar papel que falta</Button>
        </div>
      )}
      {isAdding && <MissingRoleDialog eventId={eventId} types={missingTypes} onClose={() => setIsAdding(false)} />}
    </section>
  );
}

function MissingRoleDialog({ eventId, types, onClose }: { eventId: string; types: ProfileType[]; onClose: () => void }) {
  const nameOf = ({ codigo, descricao }: ProfileType) => descricao || codigo;
  const add = useSaveMutation<ProfileType>({
    save: async type => {
      const { error } = await supabase
        .from('perfis')
        .insert({ evento_id: eventId, perfil_tipo_id: type.id, nome: nameOf(type), descricao: type.descricao })
        .select('id')
        .single();
      if (error) throw error;
    },
    getSuccessText: type => `${nameOf(type)}: papel adicionado`,
    errorText: 'O papel não foi adicionado',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['event-profiles', eventId] }),
  });

  return (
    <Dialog open onOpenChange={open => { if (!open && !add.isPending) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Qual papel falta?</DialogTitle>
          <DialogDescription>Toque para adicionar ao evento.</DialogDescription>
        </DialogHeader>
        <fieldset disabled={add.isPending} className="disabled:opacity-60">
          <ChoiceList
            label="Papéis que faltam"
            choices={types.map(type => ({ value: type.id, label: nameOf(type), hint: ROLE_HINTS[type.codigo]?.does }))}
            value={null}
            onPick={id => add.mutate(types.find(type => type.id === id)!, { onSuccess: onClose })}
          />
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
