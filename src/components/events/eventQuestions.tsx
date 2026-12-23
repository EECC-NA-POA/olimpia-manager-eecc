import type { ComponentProps, ReactNode } from 'react';
import type { FieldPathByValue, FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { formatDateOnly } from '@/lib/dates';
import type { Branch } from '@/types/api';
import type { EventFormValues } from './EventFormSchema';
import type { EventColumn } from './eventRow';
import { PhotoPreview } from './PhotoPreview';

type EventForm = UseFormReturn<EventFormValues>;

interface QuestionContext {
  form: EventForm;
  branches: Branch[];
  /** Grava a opção tocada. Na criação já segue para a próxima pergunta. */
  answer: (apply: () => void) => void;
  /** Tocar numa opção só marca: quem grava é o botão da janela */
  isSelection?: boolean;
}

/** Uma pergunta sobre o evento: a mesma na criação, em passos, e na administração, uma de cada vez */
export interface EventQuestion {
  title: string;
  hint?: string;
  /** Nome da resposta na lista de conferência */
  label: string;
  fields: Path<EventFormValues>[];
  focus?: Path<EventFormValues>;
  hideLabels?: boolean;
  isChoice?: boolean;
  /** Colunas de `eventos` que esta resposta muda */
  columns: EventColumn[];
  describe: (values: EventFormValues) => string;
  render: (context: QuestionContext) => ReactNode;
}

interface TextFieldProps<T extends FieldValues> extends Omit<ComponentProps<typeof Input>, 'form' | 'name'> {
  form: UseFormReturn<T>;
  name: FieldPathByValue<T, string>;
  label: string;
  description?: string;
}

export const TextField = <T extends FieldValues>({ form, name, label, description, ...props }: TextFieldProps<T>) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input
            autoComplete="off"
            {...props}
            {...field}
            onChange={event => {
              field.onChange(event);
              form.clearErrors(name);
            }}
          />
        </FormControl>
        {description && <FormDescription className="text-gray-700">{description}</FormDescription>}
        <FormMessage />
      </FormItem>
    )}
  />
);

const TYPES: Choice<EventFormValues['tipo']>[] = [
  { value: 'regional', label: 'Regional', hint: 'Uma cidade ou região' },
  { value: 'estadual', label: 'Estadual', hint: 'Sedes de um estado' },
  { value: 'nacional', label: 'Nacional', hint: 'Sedes de vários estados' },
  { value: 'internacional', label: 'Internacional', hint: 'Com gente de outros países' },
];

const STATUSES: Choice<EventFormValues['status_evento']>[] = [
  { value: 'ativo', label: 'Ativo', hint: 'Funcionando, com inscrição dentro do prazo' },
  { value: 'em_teste', label: 'Em teste', hint: 'A página diz que está em preparação' },
  { value: 'suspenso', label: 'Suspenso', hint: 'Fecha as inscrições por enquanto' },
  { value: 'encerrado', label: 'Encerrado', hint: 'O evento acabou e continua na lista' },
  { value: 'encerrado_oculto', label: 'Encerrado e escondido', hint: 'O evento acabou e sai da lista' },
];

type Publishing = 'now' | 'later';
const PUBLISHING: Choice<Publishing>[] = [
  { value: 'now', label: 'Sim, já pode divulgar', hint: 'Aparece na página principal e qualquer pessoa abre o link' },
  { value: 'later', label: 'Ainda não', hint: 'Fica guardado até você ligar a página em Dados do evento' },
];

const FEATURES = [
  { name: 'has_scores', label: 'Pontuação', hint: 'Os juízes lançam os resultados e os atletas acompanham.' },
  { name: 'has_attendance', label: 'Chamada', hint: 'Os monitores marcam a presença.' },
] as const;

const NO_BRANCH = 'none';

const joinFilled = (parts: string[], separator = ', ') => parts.map(part => part.trim()).filter(Boolean).join(separator);
const describeChoice = <T extends string>(choices: Choice<T>[], value: T | null) => choices.find(choice => choice.value === value)?.label ?? '';

/** Evento antigo pode estar sem o país: conta como Brasil */
const isForeign = (country = '') => !['', 'brasil'].includes(country.trim().toLowerCase());

function describeDays({ data_inicio_evento: starts, data_fim_evento: ends }: EventFormValues) {
  if (!starts) return 'A confirmar';
  return !ends || ends === starts ? formatDateOnly(starts) : `${formatDateOnly(starts)} a ${formatDateOnly(ends)}`;
}

/** Quem organiza também participa */
function changeHost(form: EventForm, branches: Branch[], name: string) {
  form.setValue('info.hostBranch', name, { shouldDirty: true });
  const host = branches.find(({ nome }) => nome === name);
  const selected = form.getValues('selectedBranches');
  if (host && !selected.includes(host.id)) form.setValue('selectedBranches', [...selected, host.id], { shouldDirty: true });
}

export const EVENT_QUESTIONS = {
  name: {
    title: 'Como se chama o evento?',
    label: 'Nome',
    fields: ['nome'],
    focus: 'nome',
    hideLabels: true,
    columns: ['nome'],
    describe: values => values.nome.trim(),
    render: ({ form }) => <TextField data-autofocus form={form} name="nome" label="Nome do evento" placeholder="Olimpíadas Estaduais 2027" />,
  },
  type: {
    title: 'Qual é o tamanho do evento?',
    label: 'Tipo',
    fields: ['tipo'],
    isChoice: true,
    columns: ['tipo'],
    describe: values => describeChoice(TYPES, values.tipo),
    render: ({ form, answer, isSelection }) => (
      <ChoiceList
        isSelection={isSelection}
        label="Tipo do evento"
        choices={TYPES}
        value={form.watch('tipo')}
        onPick={tipo => answer(() => form.setValue('tipo', tipo, { shouldDirty: true }))}
      />
    ),
  },
  about: {
    title: 'Como vai ser o evento?',
    hint: 'O que vai acontecer, quem pode participar e o que levar. Aparece na página do evento.',
    label: 'Descrição',
    fields: ['descricao'],
    focus: 'descricao',
    hideLabels: true,
    columns: ['descricao'],
    describe: values => values.descricao.trim(),
    render: ({ form }) => (
      <FormField
        control={form.control}
        name="descricao"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Como é o evento</FormLabel>
            <FormControl><Textarea data-autofocus className="text-base" rows={6} placeholder="Um dia de jogos em equipe. Traga água e roupa leve." {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    ),
  },
  days: {
    title: 'Que dia vai ser?',
    hint: 'Se ainda não sabe, pode deixar em branco. A página mostra “Data a confirmar”.',
    label: 'Dia do evento',
    fields: ['data_inicio_evento', 'data_fim_evento'],
    columns: ['data_inicio_evento', 'data_fim_evento'],
    describe: describeDays,
    render: ({ form }) => (
      <>
        <TextField form={form} name="data_inicio_evento" type="date" label="Começa em" />
        <TextField form={form} name="data_fim_evento" type="date" label="Termina em" description="Se for um dia só, deixe em branco." />
      </>
    ),
  },
  enrollment: {
    title: 'Até quando dá para se inscrever?',
    label: 'Inscrições',
    fields: ['data_fim_inscricao', 'data_inicio_inscricao'],
    columns: ['data_inicio_inscricao', 'data_fim_inscricao'],
    describe: ({ data_inicio_inscricao: opens, data_fim_inscricao: closes }) =>
      joinFilled([opens && `de ${formatDateOnly(opens)}`, closes && `até ${formatDateOnly(closes)}`], ' '),
    render: ({ form }) => (
      <>
        <TextField form={form} name="data_fim_inscricao" type="date" label="Último dia para se inscrever" />
        <TextField form={form} name="data_inicio_inscricao" type="date" label="As inscrições abrem em" />
      </>
    ),
  },
  city: {
    title: 'Em que cidade?',
    label: 'Cidade',
    fields: ['cidade', 'estado', 'pais'],
    columns: ['cidade', 'estado', 'pais'],
    describe: ({ cidade, estado, pais }) => joinFilled([cidade, estado, isForeign(pais) ? pais : '']),
    render: ({ form }) => (
      <>
        <TextField data-autofocus form={form} name="cidade" label="Cidade" />
        <TextField form={form} name="estado" label="Estado" />
        {/* No Brasil, que é quase sempre, a pergunta não aparece */}
        {(form.watch('tipo') === 'internacional' || isForeign(form.formState.defaultValues?.pais)) && (
          <TextField form={form} name="pais" label="País" />
        )}
      </>
    ),
  },
  place: {
    title: 'Em que lugar?',
    hint: 'Se ainda não sabe, pode deixar em branco.',
    label: 'Local',
    fields: ['info.place', 'info.address'],
    columns: ['descricao'],
    describe: ({ info }) => joinFilled([info.place, info.address]),
    render: ({ form }) => (
      <>
        <TextField data-autofocus form={form} name="info.place" label="Nome do lugar" placeholder="Ginásio Municipal" />
        <TextField form={form} name="info.address" label="Endereço" placeholder="Rua, número e bairro" description="Com ele, o mapa da página abre no lugar certo." />
      </>
    ),
  },
  host: {
    title: 'Quem organiza?',
    label: 'Quem organiza',
    fields: ['info.hostBranch', 'info.contact'],
    columns: ['descricao'],
    describe: ({ info }) => joinFilled([info.hostBranch, info.contact], '\n'),
    render: ({ form, branches }) => {
      const current = form.watch('info.hostBranch');
      // A sede gravada pode ter mudado de nome depois
      const names = [...new Set([current, ...branches.map(({ nome }) => nome)])].filter(Boolean);
      return (
        <>
          <FormField
            control={form.control}
            name="info.hostBranch"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Sede que organiza</FormLabel>
                <Select value={field.value || NO_BRANCH} onValueChange={value => changeHost(form, branches, value === NO_BRANCH ? '' : value)}>
                  <FormControl><SelectTrigger className="text-base"><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value={NO_BRANCH}>Não mostrar</SelectItem>
                    {names.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <TextField
            form={form}
            name="info.contact"
            label="Contato para dúvidas (opcional)"
            placeholder="Secretaria, (51) 3333-4444"
            description="Qualquer pessoa vê, mesmo sem conta."
          />
        </>
      );
    },
  },
  photo: {
    title: 'Tem uma foto para a página?',
    hint: 'Cole o link de uma foto que já está na internet. Sem ela, aparece a ilustração da escola.',
    label: 'Foto',
    fields: ['foto_evento'],
    focus: 'foto_evento',
    columns: ['foto_evento'],
    describe: values => values.foto_evento.trim() ? 'Com foto' : 'Ilustração da escola',
    render: ({ form }) => (
      <>
        <TextField data-autofocus form={form} name="foto_evento" type="url" label="Link da foto" placeholder="https://" />
        <PhotoPreview url={form.watch('foto_evento')} />
      </>
    ),
  },
  features: {
    title: 'O que o evento vai usar?',
    label: 'O evento usa',
    fields: ['has_scores', 'has_attendance'],
    columns: ['has_scores', 'has_attendance'],
    describe: values => FEATURES.filter(({ name }) => values[name]).map(({ label }) => label).join(' e ') || 'Nenhum',
    render: ({ form }) => FEATURES.map(({ name, label, hint }) => (
      <FormField
        key={name}
        control={form.control}
        name={name}
        render={({ field }) => (
          <FormItem className="flex items-center justify-between gap-4 space-y-0 rounded-lg border p-4">
            <FormLabel className="flex-1 text-base">
              {label}
              <span className="mt-1 block text-sm font-normal text-gray-700">{hint}</span>
            </FormLabel>
            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
          </FormItem>
        )}
      />
    )),
  },
  publishing: {
    title: 'Já pode aparecer para todo mundo?',
    label: 'Página pública',
    fields: ['visibilidade_publica'],
    isChoice: true,
    columns: ['visibilidade_publica'],
    describe: values => values.visibilidade_publica ? 'Ligada' : 'Desligada',
    render: ({ form, answer, isSelection }) => (
      <ChoiceList
        isSelection={isSelection}
        label="Divulgação do evento"
        choices={PUBLISHING}
        value={form.watch('visibilidade_publica') ? 'now' : 'later'}
        onPick={value => answer(() => form.setValue('visibilidade_publica', value === 'now', { shouldDirty: true }))}
      />
    ),
  },
  status: {
    title: 'Qual é a situação do evento?',
    label: 'Situação',
    fields: ['status_evento'],
    isChoice: true,
    columns: ['status_evento'],
    describe: values => describeChoice(STATUSES, values.status_evento),
    render: ({ form, answer, isSelection }) => (
      <ChoiceList
        isSelection={isSelection}
        label="Situação do evento"
        choices={STATUSES}
        value={form.watch('status_evento')}
        onPick={status => answer(() => form.setValue('status_evento', status, { shouldDirty: true }))}
      />
    ),
  },
} satisfies Record<string, EventQuestion>;

export type EventQuestionId = keyof typeof EVENT_QUESTIONS;
export const getEventQuestion = (id: EventQuestionId): EventQuestion => EVENT_QUESTIONS[id];
