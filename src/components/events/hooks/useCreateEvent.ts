import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useAuth } from '@/contexts/AuthContext';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { EMPTY_EVENT_INFO } from '@/lib/eventInfo';
import type { Branch } from '@/types/api';
import { EMPTY_FEE, type EventFormValues, eventSchema } from '../EventFormSchema';
import { type CreatedEvent, createEventWithProfiles } from '../services/eventCreationService';

interface UseCreateEventProps {
  /** Sede de quem está criando: já vem marcada, com a cidade dela */
  ownBranch?: Branch;
  onSavingChange: (isSaving: boolean) => void;
  onCreated: (created: CreatedEvent) => void;
}

export function useCreateEvent({ ownBranch, onSavingChange, onCreated }: UseCreateEventProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    // Quem leva ao primeiro erro é o scrollToFirstError
    shouldFocusError: false,
    defaultValues: {
      nome: '',
      descricao: '',
      tipo: undefined,
      data_inicio_inscricao: '',
      data_fim_inscricao: '',
      data_inicio_evento: '',
      data_fim_evento: '',
      pais: 'Brasil',
      estado: ownBranch?.estado ?? '',
      cidade: ownBranch?.cidade ?? '',
      info: { ...EMPTY_EVENT_INFO, hostBranch: ownBranch?.nome ?? '' },
      status_evento: 'ativo',
      visibilidade_publica: true,
      foto_evento: '',
      selectedBranches: ownBranch ? [ownBranch.id] : [],
      has_scores: true,
      has_attendance: true,
      fees: { athlete: EMPTY_FEE, audience: EMPTY_FEE },
    },
  });

  const onSubmit = async (data: EventFormValues) => {
    if (!user?.id) return;
    setError('');
    onSavingChange(true);
    try {
      const created = await createEventWithProfiles(data, user.id);
      window.dispatchEvent(new CustomEvent('eventCreated'));
      queryClient.invalidateQueries({ queryKey: ['public-events'] });
      onCreated(created);
    } catch (submitError: any) {
      console.error('Evento não criado:', submitError);
      setError(submitError?.code === '23505'
        ? 'Já existe um evento com este nome. Mude o nome e tente de novo.'
        : `O evento não foi criado. ${getActionErrorDescription(submitError)}`);
    } finally {
      onSavingChange(false);
    }
  };

  return { form, error, onSubmit };
}
