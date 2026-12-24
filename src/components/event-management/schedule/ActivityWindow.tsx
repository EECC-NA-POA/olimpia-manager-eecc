import { useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { cn } from '@/lib/utils';
import { AudienceFields, NameField, NextDayQuestion, PlaceFields, WhenFields } from './ActivityFields';
import type { ActivityViewProps } from './ActivitySteps';
import { DeleteActivityButton } from './DeleteActivityButton';
import { t } from '@/i18n/t';

const REPEATS = [{ isWeekly: false, label: t('Um dia só') }, { isWeekly: true, label: t('Toda semana') }];

/** No computador: tudo à vista, numa janela só */
export function ActivityWindow({
  form, options, canBeForEveryone, hasAudience, isSaving, onSubmit, onDelete, onLeave,
}: ActivityViewProps & { onLeave: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const isWeekly = form.watch('isWeekly');
  const submit = form.handleSubmit(onSubmit, () => scrollToFirstError(formRef.current));
  const isOnlyNightMissing = Object.keys(form.formState.errors).length === 1;

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      <NameField form={form} />
      <div role="group" aria-label={t('Quando acontece')} className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {REPEATS.map(option => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.isWeekly === isWeekly}
            onClick={() => { form.setValue('isWeekly', option.isWeekly); form.clearErrors(); }}
            className={cn(
              'min-h-[max(2.5rem,var(--tap))] rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              option.isWeekly === isWeekly ? 'bg-card font-semibold shadow-sm' : 'font-medium text-foreground/80'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <WhenFields form={form} />
      <PlaceFields form={form} />
      {hasAudience && <AudienceFields form={form} options={options} canBeForEveryone={canBeForEveryone} />}
      {isOnlyNightMissing && <NextDayQuestion form={form} onConfirm={submit} />}

      <div className="sticky -bottom-6 -mx-6 -mb-6 flex items-center gap-2 border-t bg-background px-6 pb-6 pt-3">
        {onDelete && <DeleteActivityButton disabled={isSaving} onClick={onDelete} />}
        <Button type="button" variant="outline" className="ml-auto text-base" disabled={isSaving} onClick={onLeave}>{t('Voltar')}</Button>
        <Button type="submit" className="text-base" disabled={isSaving}>
          {isSaving && <Loader2 className="animate-spin" />}
          {t('Salvar atividade')}
        </Button>
      </div>
    </form>
  );
}
