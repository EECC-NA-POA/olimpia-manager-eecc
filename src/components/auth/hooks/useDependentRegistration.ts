import { useRef, useState } from 'react';
import { toast } from "sonner";
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getAuthErrorMessage } from '@/lib/auth/authErrors';
import { onlyDigits } from '@/lib/masks';
import { DEPENDENTS_QUERY_KEY } from '../../athlete/DependentsTable';
import { DependentRegisterFormData } from '../types/form-types';
import { formatBirthDate } from '../utils/registrationUtils';

const EVENT_NOT_READY =
  'Este evento ainda não está pronto para receber dependentes. Avise a organização do evento.';

/** Mensagem para quem está na tela. O erro original fica no console. */
const getErrorMessage = (error: any): string => {
  const message: string = error?.message ?? '';
  if (error?.code === '23505') return 'Já existe um cadastro com este documento. Confira o número.';
  // Textos que a função do banco devolve quando faltam perfis ou taxas no evento
  if (/profiles? not found|registration fee not found/i.test(message)) return EVENT_NOT_READY;
  return getAuthErrorMessage(error, 'Não foi possível cadastrar o dependente. Tente de novo em alguns minutos.');
};

async function createDependent(values: DependentRegisterFormData, guardianId: string, birthDate: string) {
  const { data: guardian, error: guardianError } = await supabase
    .from('usuarios')
    .select('telefone, filial_id')
    .eq('id', guardianId)
    .single();
  if (guardianError) throw guardianError;

  const { data: dependent, error } = await supabase
    .from('usuarios')
    .insert({
      nome_completo: values.nome.trim().replace(/\s+/g, ' '),
      telefone: guardian.telefone,
      filial_id: guardian.filial_id,
      tipo_documento: values.tipo_documento,
      numero_documento: values.tipo_documento === 'CPF' ? onlyDigits(values.numero_documento) : values.numero_documento,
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

export const useDependentRegistration = (guardianId: string | undefined, eventId: string | null, onSuccess?: () => void) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const queryClient = useQueryClient();

  const handleSubmit = async (values: DependentRegisterFormData) => {
    if (submittingRef.current) return;
    if (!guardianId || !eventId) {
      setError('Não encontramos o evento atual. Volte, escolha o evento e tente de novo.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    let dependentId: string | null = null;
    try {
      const birthDate = formatBirthDate(values.data_nascimento)!;
      dependentId = await createDependent(values, guardianId, birthDate);
      await enrollDependent(dependentId, eventId, birthDate, values.modalidades);

      toast.success('Dependente cadastrado!');
      queryClient.invalidateQueries({ queryKey: DEPENDENTS_QUERY_KEY(guardianId, eventId) });
      onSuccess?.();
    } catch (error) {
      console.error('Erro ao cadastrar dependente:', error);
      // Desfaz a criança criada pela metade, para a nova tentativa não duplicar
      if (dependentId) {
        const { error: cleanupError } = await supabase.from('usuarios').delete().eq('id', dependentId);
        if (cleanupError) console.error('Não foi possível desfazer o cadastro incompleto:', cleanupError);
      }
      setError(getErrorMessage(error));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, error, handleSubmit };
};
