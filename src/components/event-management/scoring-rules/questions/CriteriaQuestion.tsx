import { type KeyboardEvent, useId, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MAX_CRITERIA } from '@/lib/templates/criteria';
import { normalizeText } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { SetupValues } from './question';
import { t, tSaved } from '@/i18n/t';

interface CriteriaQuestionProps {
  form: UseFormReturn<SetupValues>;
  suggestions: string[];
}

const plateClass = 'relative flex min-h-12 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[15px] font-semibold leading-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
const emptyClass = 'border-2 border-dashed border-[#9CC5AC] text-white';

/** O que os jurados avaliam, como a mesa que eles vão ver: uma placa para cada nota */
export function CriteriaQuestion({ form, suggestions }: CriteriaQuestionProps) {
  const id = useId();
  const { criteria, newCriterion } = form.watch();
  const [options, setOptions] = useState(() => [...new Set([...suggestions, ...criteria.map(({ label }) => label)])]);
  const [isAdding, setIsAdding] = useState(false);
  const selected = criteria.map(({ label }) => label);
  const isFull = selected.length >= MAX_CRITERIA;

  const choose = (labels: string[]) => {
    const weightOf = (label: string) => criteria.find(criterion => criterion.label === label)?.weight ?? 1;
    form.setValue('criteria', labels.map(label => ({ label, weight: weightOf(label) })), { shouldDirty: true });
    form.clearErrors(['criteria', 'newCriterion']);
  };
  const toggle = (label: string) => choose(options.filter(option => option === label ? !selected.includes(label) : selected.includes(option)));

  const add = () => {
    const label = newCriterion.trim();
    if (!label) return;
    const known = options.find(option => normalizeText(option) === normalizeText(label));
    if (!known) setOptions([...options, label]);
    form.setValue('newCriterion', '');
    if (!known || !selected.includes(known)) choose([...selected, known ?? label]);
    setIsAdding(false);
  };
  const handleEnter = (event: KeyboardEvent) => {
    // Sem isto, o "Ir" do teclado passaria para a próxima pergunta
    if (event.key !== 'Enter') return;
    event.preventDefault();
    add();
  };

  return (
    <>
      <FormField
        control={form.control}
        name="criteria"
        render={() => (
          <FormItem>
            <div role="group" aria-label={t('O que é avaliado')} className="grid grid-cols-2 gap-2 rounded-2xl bg-olimpics-green-deep p-2.5 pb-3">
              {options.map(option => {
                const isOn = selected.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isOn}
                    disabled={isFull && !isOn}
                    onClick={() => toggle(option)}
                    className={cn(plateClass, isOn ? 'bg-[#FFFDF6] text-[#15241C] shadow-[0_3px_0_#CDBE9F]' : emptyClass, 'disabled:opacity-50')}
                  >
                    <span className="min-w-0 flex-1 hyphens-auto break-words">{tSaved(option)}</span>
                    {isOn && <Check className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-primary p-[3px] text-white ring-2 ring-olimpics-green-deep" strokeWidth={4} aria-hidden />}
                  </button>
                );
              })}
              {!isFull && (
                <button type="button" aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)} className={cn(plateClass, emptyClass)}>
                  <Plus className="h-5 w-5 shrink-0" aria-hidden />
                  {t('Outro')}
                </button>
              )}
            </div>
            <p className="text-sm text-gray-700" aria-live="polite">
              {isFull ? t`São ${MAX_CRITERIA} no máximo. Para trocar, desmarque um.` : t`${selected.length} de até ${MAX_CRITERIA}`}
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
      {(isAdding || newCriterion) && (
        <FormField
          control={form.control}
          name="newCriterion"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor={id}>{t('O que mais eles avaliam?')}</FormLabel>
              <div className="flex gap-2">
                <Input id={id} autoFocus autoComplete="off" maxLength={40} {...field} onKeyDown={handleEnter} />
                <Button type="button" variant="outline" className="shrink-0" onClick={add}>{t('Adicionar')}</Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
}
