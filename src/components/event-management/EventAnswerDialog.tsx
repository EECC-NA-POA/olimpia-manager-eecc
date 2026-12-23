import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { type EventFormValues, eventSchema } from '@/components/events/EventFormSchema';
import { type EventQuestionId, getEventQuestion } from '@/components/events/eventQuestions';
import { type EventColumn, type EventRow, fromEventRow, toEventRow } from '@/components/events/eventRow';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import type { Branch } from '@/types/api';
import { AnswerDialog } from './AnswerDialog';

async function saveColumns(event: EventRow, data: EventFormValues, columns: EventColumn[]) {
  const row = toEventRow(data);
  const changes = Object.fromEntries(columns.map(column => [column, row[column]]));
  // Sem .select(): quem esconde o evento pode perder a leitura dele, e o banco recusaria a gravação inteira
  const { error } = await supabase.from('eventos').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', event.id);
  if (error) throw error.code === '23505' ? new ActionError('Já existe um evento com este nome.') : error;

  // Sem permissão o banco não acusa erro, só não muda nada: confere pela hora da última mudança
  const { data: saved, error: readError } = await supabase.from('eventos').select('updated_at').eq('id', event.id).maybeSingle();
  if (readError) throw readError;
  if (saved && saved.updated_at === event.updated_at) {
    throw new ActionError('O sistema não aceitou a mudança. Confira se você é administrador deste evento.');
  }
}

interface EventAnswerDialogProps {
  event: EventRow;
  questionId: EventQuestionId;
  branches: Branch[];
  onClose: () => void;
}

/** Muda uma resposta do evento de cada vez e grava só ela */
export function EventAnswerDialog({ event, questionId, branches, onClose }: EventAnswerDialogProps) {
  const { title, hint, label, fields, hideLabels, columns, render } = getEventQuestion(questionId);
  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    shouldFocusError: false,
    defaultValues: fromEventRow(event),
  });

  const save = useSaveMutation<EventFormValues>({
    save: data => saveColumns(event, data, columns),
    getSuccessText: () => `${label}: mudança salva`,
    errorText: 'A mudança não foi salva',
    refresh: queryClient => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
      // O nome e os recursos ligados aparecem no menu
      queryClient.invalidateQueries({ queryKey: ['active-event', event.id] }),
      queryClient.invalidateQueries({ queryKey: ['public-events'] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]),
  });

  return (
    <AnswerDialog title={title} hint={hint} form={form} fields={fields} hideLabels={hideLabels} save={save} onClose={onClose}>
      {render({ form, branches, answer: apply => apply(), isSelection: true })}
    </AnswerDialog>
  );
}
