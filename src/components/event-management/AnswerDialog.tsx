import { type ReactNode, useRef } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { Form } from '@/components/ui/form';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { cn } from '@/lib/utils';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { t } from '@/i18n/t';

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

/** Janela de uma pergunta só, respondida num formulário. Fecha quando o banco confirmou. */
export function AnswerDialog<T extends FieldValues>({ title, hint, form, fields, hideLabels, save, saveLabel = t('Salvar'), onClose, children }: AnswerDialogProps<T>) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { isDirty } = form.formState;

  const handleSubmit = async () => {
    if (!await form.trigger(fields)) scrollToFirstError(contentRef.current);
    else if (isDirty) save.mutate(form.getValues(), { onSuccess: onClose });
    else onClose();
  };

  return (
    <Form {...form}>
      <QuestionDialog title={title} description={hint} onClose={onClose} isDirty={isDirty} isSaving={save.isPending} submitLabel={saveLabel} onSubmit={handleSubmit}>
        <div ref={contentRef} className={cn('space-y-4', hideLabels && '[&_label]:sr-only')}>{children}</div>
      </QuestionDialog>
    </Form>
  );
}
