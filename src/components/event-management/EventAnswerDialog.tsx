import { type FormEvent, useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { type EventFormValues, eventSchema } from '@/components/events/EventFormSchema';
import { type EventQuestionId, getEventQuestion } from '@/components/events/eventQuestions';
import { type EventColumn, type EventRow, fromEventRow, toEventRow } from '@/components/events/eventRow';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import type { Branch } from '@/types/api';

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
  const formRef = useRef<HTMLFormElement>(null);
  const { title, hint, label, fields, hideLabels, columns, render } = getEventQuestion(questionId);
  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    shouldFocusError: false,
    defaultValues: fromEventRow(event),
  });
  const { isDirty } = form.formState;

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

  const handleSubmit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    if (save.isPending) return;
    // Só esta pergunta: um evento antigo pode ter outra resposta faltando
    if (await form.trigger(fields)) save.mutate(form.getValues(), { onSuccess: onClose });
    else scrollToFirstError(formRef.current);
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
      {/* Toque fora da janela apagaria o que já foi digitado */}
      <DialogContent className="max-w-lg" onInteractOutside={interaction => { if (isDirty) interaction.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={cn(!hint && 'sr-only')}>{hint ?? 'Mude a resposta e salve.'}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
            <div className={cn('space-y-4', hideLabels && '[&_label]:sr-only')}>
              {render({ form, branches, answer: apply => apply(), isSelection: true })}
            </div>
            <DialogFooter className="sticky -bottom-6 bg-background py-3">
              <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Voltar</Button>
              <Button type="submit" disabled={save.isPending || !isDirty}>
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
