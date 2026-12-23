import { type KeyboardEvent, useId, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { normalizeText } from '@/lib/text';
import type { SetupValues } from './question';

interface CriteriaQuestionProps {
  form: UseFormReturn<SetupValues>;
  suggestions: string[];
}

/** O que os jurados avaliam: sugestões para marcar, e o que a organização quiser escrever */
export function CriteriaQuestion({ form, suggestions }: CriteriaQuestionProps) {
  const id = useId();
  const { criteria, newCriterion } = form.watch();
  const [options, setOptions] = useState(() => [...new Set([...suggestions, ...criteria.map(({ label }) => label)])]);
  const choose = (labels: string[]) => {
    const weightOf = (label: string) => criteria.find(criterion => criterion.label === label)?.weight ?? 1;
    form.setValue('criteria', labels.map(label => ({ label, weight: weightOf(label) })), { shouldDirty: true });
    form.clearErrors(['criteria', 'newCriterion']);
  };
  const selected = criteria.map(({ label }) => label);

  const add = () => {
    const label = newCriterion.trim();
    if (!label) return;
    const known = options.find(option => normalizeText(option) === normalizeText(label));
    if (!known) setOptions([...options, label]);
    form.setValue('newCriterion', '');
    if (!known || !selected.includes(known)) choose([...selected, known ?? label]);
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
            <ToggleList
              label="O que é avaliado"
              options={options.map(option => ({ value: option, label: option }))}
              selected={selected}
              onToggle={(label, isOn) => choose(options.filter(option => option === label ? isOn : selected.includes(option)))}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="newCriterion"
        render={({ field }) => (
          <FormItem>
            <FormLabel htmlFor={id}>Falta algum?</FormLabel>
            <div className="flex gap-2">
              <Input id={id} autoComplete="off" maxLength={60} {...field} onKeyDown={handleEnter} />
              <Button type="button" variant="outline" className="shrink-0" onClick={add}>
                <Plus className="mr-1 h-4 w-4" />
                Adicionar
              </Button>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
