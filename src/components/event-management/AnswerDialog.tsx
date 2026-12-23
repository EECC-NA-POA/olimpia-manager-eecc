import { type FormEvent, type ReactNode, useRef } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';

interface AnswerDialogProps<T extends FieldValues> {
  title: string;
  hint?: string;
  form: UseFormReturn<T>;
  /** Só estes são conferidos: um registro antigo pode ter outra resposta faltando */
  fields: Path<T>[];
  /** O título já faz a pergunta */
  hideLabels?: boolean;
  save: UseMutationResult<unknown, Error, T>;
  saveLabel?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Janela de uma pergunta só. Fecha quando o banco confirmou. */
export function AnswerDialog<T extends FieldValues>({ title, hint, form, fields, hideLabels, save, saveLabel = 'Salvar', onClose, children }: AnswerDialogProps<T>) {
  const formRef = useRef<HTMLFormElement>(null);
  const { isDirty } = form.formState;

  const handleSubmit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    if (save.isPending) return;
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
            <div className={cn('space-y-4', hideLabels && '[&_label]:sr-only')}>{children}</div>
            <DialogFooter className="sticky -bottom-6 bg-background py-3">
              <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Voltar</Button>
              <Button type="submit" disabled={save.isPending || !isDirty}>
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {saveLabel}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
