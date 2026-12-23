import { type KeyboardEvent, useId } from 'react';
import type { FieldPathByValue, UseFormReturn } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { type Choice, ToggleList } from '@/components/ui/choice-list';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { parseDecimal } from '@/lib/scoring';
import type { GameResult, RaceStart, TemplateAnswers, TemplateKind } from '@/lib/scoringTemplates';
import { normalizeText } from '@/lib/text';

/** `newCriterion`: o que está escrito e ainda não entrou na lista */
export type SetupValues = TemplateAnswers & { newCriterion: string };
type SetupForm = UseFormReturn<SetupValues>;

const createNumberCheck = (max: number, message: string) =>
  z.string().refine(text => { const number = parseDecimal(text); return number !== null && number > 0 && number <= max; }, message);

/** Só o que se digita ou marca: as outras respostas são botões */
export const setupSchema = z.object({
  maxDistance: createNumberCheck(100, 'Digite a medida em metros, até 100. Exemplo: 9.'),
  shotValue: createNumberCheck(1000, 'Digite só o número. Exemplo: 10.'),
  criteria: z.array(z.any()).min(1, 'Marque pelo menos um.'),
  newCriterion: z.string().refine(text => !text.trim(), 'Toque em Adicionar para incluir, ou apague o que escreveu.'),
}).passthrough();

export const KINDS: Choice<TemplateKind | 'custom'>[] = [
  { value: 'race', label: 'Quem faz o menor tempo', hint: 'Corrida, natação, ciclismo' },
  { value: 'attempts', label: 'Quem vai mais longe ou mais alto', hint: 'Salto, dardo, peso' },
  { value: 'rounds', label: 'Quem soma mais pontos em séries', hint: 'Tiro com arco, boliche' },
  { value: 'criteria', label: 'Quem recebe a melhor nota', hint: 'Poesia, dança, ginástica' },
  { value: 'games', label: 'Quem ganha mais jogos', hint: 'Vôlei, futsal, tênis de mesa, xadrez' },
  { value: 'custom', label: 'De outro jeito', hint: 'Montar a ficha campo por campo' },
];

export const STARTS: Choice<RaceStart>[] = [
  { value: 'lanes', label: 'Em raias', hint: 'Pista ou piscina, uma turma por vez' },
  { value: 'heats', label: 'Em turmas, sem raias', hint: 'Uma bateria depois da outra' },
  { value: 'single', label: 'Todos juntos', hint: 'Rua, trilha ou prova longa' },
];

export const FINALS: Choice<'yes' | 'no'>[] = [
  { value: 'yes', label: 'Sim', hint: 'Os melhores fazem mais uma bateria' },
  { value: 'no', label: 'Não', hint: 'Vale o melhor tempo de todas as baterias' },
];

export const EXTRAS: Choice<string>[] = [
  { value: '0', label: 'Não', hint: 'Todos têm a mesma quantidade' },
  { value: '1', label: 'Sim, mais 1' },
  { value: '2', label: 'Sim, mais 2' },
  { value: '3', label: 'Sim, mais 3' },
];

export const SCALES: Choice<string>[] = [
  { value: '0-10', label: 'De 0 a 10' },
  { value: '5-10', label: 'De 5 a 10', hint: 'Mais leve para crianças' },
  { value: '0-5', label: 'De 0 a 5' },
  { value: '0-100', label: 'De 0 a 100' },
];

export const GAME_RESULTS: Choice<GameResult>[] = [
  { value: 'wins', label: 'Quantas vitórias teve', hint: 'Ganha quem vencer mais jogos' },
  { value: 'points', label: 'Quantos pontos somou', hint: 'Exemplo: vitória vale 3 e empate vale 1' },
  { value: 'match', label: 'O placar', hint: 'Quando é um jogo só' },
];

export const describe = <T extends string>(choices: Choice<T>[], value: T | null) => choices.find(choice => choice.value === value)?.label ?? '';
export const describeScale = (scale: string) => `De ${scale.replace('-', ' a ')}`;

interface NumberFieldProps {
  form: SetupForm;
  name: FieldPathByValue<SetupValues, string>;
  label: string;
}

export const NumberField = ({ form, name, label }: NumberFieldProps) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input inputMode="decimal" autoComplete="off" {...field} onChange={event => { field.onChange(event); form.clearErrors(name); }} />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

interface CriteriaQuestionProps {
  form: SetupForm;
  /** Sugestões e os que a organização já escreveu */
  options: string[];
  onAdd: (label: string) => void;
}

export function CriteriaQuestion({ form, options, onAdd }: CriteriaQuestionProps) {
  const id = useId();
  const { criteria, newCriterion } = form.watch();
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
    if (!known) onAdd(label);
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
