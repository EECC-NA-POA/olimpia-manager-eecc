import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import type { Profile, RegistrationFee } from './types';
import { t } from '@/i18n/t';

type FeeChanges = Partial<RegistrationFee>;

async function saveFee(eventId: string, profileId: number, changes: FeeChanges) {
  const fees = supabase.from('taxas_inscricao');
  // Só a resposta do valor cria a taxa. As outras mudam a que existe.
  const { data, error } = await ('valor' in changes
    ? fees.upsert({ evento_id: eventId, perfil_id: profileId, ...changes }, { onConflict: 'perfil_id' })
    : fees.update(changes).eq('perfil_id', profileId)
  ).select('id');
  if (error) throw error;
  if (!data.length) throw new ActionError(t('O sistema não aceitou a mudança. Confira se você é administrador deste evento.'));
}

/** Grava só as colunas da pergunta respondida */
export const useSaveFee = <T,>(eventId: string, profile: Profile, getChanges: (values: T) => FeeChanges, successText: string) =>
  useSaveMutation<T>({
    save: values => saveFee(eventId, profile.id, getChanges(values)),
    getSuccessText: () => successText,
    errorText: t('A mudança não foi salva'),
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['event-profiles', eventId] }),
  });
