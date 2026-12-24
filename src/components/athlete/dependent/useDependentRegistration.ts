import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getDependentsQueryKey } from '@/components/athlete-dashboard/hooks/useDependentEnrollments';
import type { DependentRegisterFormData } from '@/components/auth/types/form-types';
import { formatBirthDate } from '@/components/auth/utils/registrationUtils';
import { supabase } from '@/lib/supabase';
import { getAuthErrorMessage } from '@/lib/auth/authErrors';
import { cleanDocument } from '@/lib/masks';
import { t } from '@/i18n/t';

const EVENT_NOT_READY =
  t('Este evento ainda não está pronto para inscrever crianças. Avise a organização.');

/** Mensagem para quem está na tela. O erro original fica no console. */
const getErrorMessage = (error: any): string => {
  const message: string = error?.message ?? '';
  // Textos que a função do banco devolve quando faltam perfis ou taxas no evento
  if (/profiles? not found|registration fee not found/i.test(message)) return EVENT_NOT_READY;
  return getAuthErrorMessage(error, t('Não foi possível inscrever a criança. Tente de novo em alguns minutos.'));
};

async function createDependent(values: DependentRegisterFormData, guardianId: string, birthDate: string) {
  const { data: guardian, error: guardianError } = await supabase
    .from('usuarios')
    .select('telefone, filial_id')
    .eq('id', guardianId)
    .single();
  if (guardianError) throw guardianError;

  const number = cleanDocument(values.tipo_documento, values.numero_documento);
  const { data: dependent, error } = await supabase
    .from('usuarios')
    .insert({
      nome_completo: values.nome.trim().replace(/\s+/g, ' '),
      telefone: guardian.telefone,
      filial_id: guardian.filial_id,
      // Sem documento não vai como CPF: o banco recusa CPF vazio
      tipo_documento: number ? values.tipo_documento : 'OUTRO',
      numero_documento: number,
      genero: values.genero,
      data_nascimento: birthDate,
      usuario_registrador_id: guardianId,
      confirmado: true,
    })
    .select('id')
    .single();
  if (error) throw error;
  return dependent.id as string;
}

async function enrollDependent(dependentId: string, eventId: string, birthDate: string, modalityIds: string[]) {
  const { error: registrationError } = await supabase.rpc('process_dependent_registration', {
    p_dependent_id: dependentId,
    p_event_id: eventId,
    p_birth_date: birthDate,
  });
  if (registrationError) throw registrationError;

  const { error: modalitiesError } = await supabase.from('inscricoes_modalidades').insert(
    modalityIds.map(modalityId => ({
      atleta_id: dependentId,
      modalidade_id: modalityId,
      evento_id: eventId,
      status: 'pendente',
      data_inscricao: new Date().toISOString(),
    }))
  );
  if (modalitiesError) throw modalitiesError;
}

type Result = { status: 'registered' } | { status: 'document_refused' } | { status: 'failed'; message: string };

export const useDependentRegistration = (guardianId: string, eventId: string) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  // O estado só chega no próximo desenho da tela; dois toques rápidos passariam por ele
  const submittingRef = useRef(false);
  const queryClient = useQueryClient();

  /** Nulo quando já há um envio em andamento */
  const register = async (values: DependentRegisterFormData): Promise<Result | null> => {
    if (submittingRef.current) return null;
    submittingRef.current = true;
    setIsSubmitting(true);
    let dependentId: string | null = null;
    try {
      const birthDate = formatBirthDate(values.data_nascimento)!;
      dependentId = await createDependent(values, guardianId, birthDate);
      await enrollDependent(dependentId, eventId, birthDate, values.modalidades);
      queryClient.invalidateQueries({ queryKey: getDependentsQueryKey(guardianId, eventId) });
      return { status: 'registered' };
    } catch (error) {
      console.error('Erro ao cadastrar dependente:', error);
      // Desfaz a criança criada pela metade, para a nova tentativa não duplicar
      if (dependentId) {
        const { error: cleanupError } = await supabase.from('usuarios').delete().eq('id', dependentId);
        if (cleanupError) console.error('Não foi possível desfazer o cadastro incompleto:', cleanupError);
      } else {
        const { code } = error as { code?: string };
        // Repetido, ou o banco não aceitou a criança sem documento
        if (code === '23505' || (code === '23514' && !values.numero_documento)) return { status: 'document_refused' };
      }
      return { status: 'failed', message: getErrorMessage(error) };
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, register };
};
