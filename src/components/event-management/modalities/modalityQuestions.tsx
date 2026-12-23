import type { ReactNode } from 'react';
import type { Path, UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { MAX_DEPENDENT_AGE } from '@/components/auth/types/form-types';
import { TextField } from '@/components/events/eventQuestions';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import type { EventModality } from '@/hooks/useEventModalities';
import type { ModalityAnswers } from './modalityApi';

const answered = z.string().min(1, 'Escolha uma opção');

export const modalitySchema = z.object({
  nome: z.string().trim().min(1, 'Escreva o nome da modalidade'),
  tipo_modalidade: answered,
  categoria: answered,
  faixa_etaria: answered,
  tipo_pontuacao: answered,
  status: answered,
  limit: answered,
  limite_vagas: z.string(),
}).superRefine(({ limit, limite_vagas }, context) => {
  if (limit === 'some' && !/^0*[1-9]\d{0,5}$/.test(limite_vagas)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['limite_vagas'], message: 'Escreva quantas vagas, só com números' });
  }
});

export type ModalityValues = z.infer<typeof modalitySchema>;
type ModalityFormReturn = UseFormReturn<ModalityValues>;

interface QuestionContext {
  form: ModalityFormReturn;
  answer: (apply: () => void) => void;
  isSelection?: boolean;
}

interface ModalityQuestion {
  title: string;
  /** Nome da resposta na lista */
  label: string;
  fields: Path<ModalityValues>[];
  focus?: Path<ModalityValues>;
  isChoice?: boolean;
  describe: (values: ModalityValues) => string;
  getAnswer: (values: ModalityValues) => Partial<ModalityAnswers>;
  render: (context: QuestionContext) => ReactNode;
}

type ChoiceField = Exclude<keyof ModalityValues, 'nome' | 'limite_vagas'>;

const CHOICES: Record<ChoiceField, Choice<string>[]> = {
  tipo_modalidade: [
    { value: 'individual', label: 'Sozinho' },
    { value: 'coletivo', label: 'Em equipe' },
  ],
  categoria: [
    { value: 'misto', label: 'Homens e mulheres juntos' },
    { value: 'feminino', label: 'Só mulheres' },
    { value: 'masculino', label: 'Só homens' },
  ],
  faixa_etaria: [
    { value: 'adulto', label: 'Adultos', hint: `A partir de ${MAX_DEPENDENT_AGE + 1} anos` },
    { value: 'infantil', label: 'Crianças', hint: `Até ${MAX_DEPENDENT_AGE} anos` },
  ],
  tipo_pontuacao: [
    { value: 'tempo', label: 'Tempo', hint: 'Corrida, natação' },
    { value: 'distancia', label: 'Distância', hint: 'Saltos, lançamentos' },
    { value: 'pontos', label: 'Pontos', hint: 'Jogos, arco, xadrez' },
  ],
  status: [
    { value: 'Ativa', label: 'Ativa', hint: 'Aceita inscrição' },
    { value: 'Em análise', label: 'Em análise', hint: 'O atleta ainda não vê' },
    { value: 'Esgotada', label: 'Esgotada', hint: 'Aparece para o atleta, mas sem vaga' },
    { value: 'Cancelada', label: 'Cancelada', hint: 'Some para o atleta' },
  ],
  limit: [
    { value: 'none', label: 'Sem limite' },
    { value: 'some', label: 'Tem limite' },
  ],
};

const describeChoice = (field: ChoiceField, value: string) => CHOICES[field].find(choice => choice.value === value)?.label ?? value;

const PickField = ({ form, name, label, answer, isSelection }: QuestionContext & { name: ChoiceField; label: string }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <ChoiceList
          isSelection={isSelection}
          label={label}
          choices={CHOICES[name]}
          value={field.value}
          onPick={value => answer(() => form.setValue(name, value, { shouldDirty: true, shouldValidate: true }))}
        />
        <FormMessage />
      </FormItem>
    )}
  />
);

const askChoice = (name: Exclude<ChoiceField, 'limit'>, label: string, title: string): ModalityQuestion => ({
  title,
  label,
  fields: [name],
  isChoice: true,
  describe: values => describeChoice(name, values[name]),
  getAnswer: values => ({ [name]: values[name] }),
  render: context => <PickField {...context} name={name} label={label} />,
});

export const LimitField = ({ form }: { form: ModalityFormReturn }) => (
  <TextField form={form} name="limite_vagas" label="Quantas vagas" inputMode="numeric" maxLength={6} placeholder="30" />
);

const getLimit = ({ limit, limite_vagas }: ModalityValues) => limit === 'some' ? Number(limite_vagas) : 0;

export const MODALITY_QUESTIONS = {
  nome: {
    title: 'Qual é a modalidade?',
    label: 'Nome',
    fields: ['nome'],
    focus: 'nome',
    describe: values => values.nome.trim(),
    getAnswer: values => ({ nome: values.nome.trim() }),
    render: ({ form }) => <TextField data-autofocus form={form} name="nome" label="Nome da modalidade" placeholder="Corrida 100 metros" />,
  },
  tipo_modalidade: askChoice('tipo_modalidade', 'Como se compete', 'Como se compete?'),
  categoria: askChoice('categoria', 'Quem pode participar', 'Quem pode participar?'),
  faixa_etaria: askChoice('faixa_etaria', 'Idade', 'É para adultos ou crianças?'),
  tipo_pontuacao: askChoice('tipo_pontuacao', 'Resultado', 'Como se mede o resultado?'),
  vagas: {
    title: 'Tem limite de vagas?',
    label: 'Vagas',
    fields: ['limit', 'limite_vagas'],
    isChoice: true,
    describe: values => values.limit === 'some' ? `${Number(values.limite_vagas)} vagas` : 'Sem limite',
    getAnswer: values => ({ limite_vagas: getLimit(values) }),
    // Na criação, a quantidade é a pergunta seguinte
    render: context => (
      <>
        <PickField {...context} name="limit" label="Limite de vagas" />
        {context.isSelection && context.form.watch('limit') === 'some' && <LimitField form={context.form} />}
      </>
    ),
  },
  status: askChoice('status', 'Situação', 'Qual é a situação da modalidade?'),
} satisfies Record<string, ModalityQuestion>;

export type ModalityQuestionId = keyof typeof MODALITY_QUESTIONS;

export const getModalityQuestion = (id: ModalityQuestionId): ModalityQuestion => MODALITY_QUESTIONS[id];

export const NEW_MODALITY: ModalityValues = {
  nome: '', tipo_modalidade: '', categoria: '', faixa_etaria: '', tipo_pontuacao: '', status: 'Ativa', limit: '', limite_vagas: '',
};

export const toModalityValues = (modality: EventModality): ModalityValues => ({
  nome: modality.nome,
  tipo_modalidade: modality.tipo_modalidade ?? '',
  categoria: modality.categoria ?? '',
  faixa_etaria: modality.faixa_etaria ?? '',
  tipo_pontuacao: modality.tipo_pontuacao ?? '',
  status: modality.status ?? '',
  limit: modality.limite_vagas ? 'some' : 'none',
  limite_vagas: modality.limite_vagas ? String(modality.limite_vagas) : '',
});

/** Todas as respostas, como o banco guarda */
export const toModalityAnswers = (values: ModalityValues): ModalityAnswers => ({
  nome: values.nome.trim(),
  tipo_modalidade: values.tipo_modalidade,
  categoria: values.categoria,
  faixa_etaria: values.faixa_etaria,
  tipo_pontuacao: values.tipo_pontuacao,
  status: values.status,
  limite_vagas: getLimit(values),
  grupo: null,
});

/** "Individual, misto, adulto, por tempo" */
export const describeModality = ({ tipo_modalidade, categoria, faixa_etaria, tipo_pontuacao }: EventModality) => {
  const text = [
    tipo_modalidade,
    categoria,
    faixa_etaria,
    tipo_pontuacao && `por ${tipo_pontuacao === 'distancia' ? 'distância' : tipo_pontuacao}`,
  ].filter(Boolean).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const describeVacancies = ({ limite_vagas, vagas_ocupadas }: EventModality) => {
  const enrolled = vagas_ocupadas ?? 0;
  if (!limite_vagas) return `${enrolled} ${enrolled === 1 ? 'inscrito' : 'inscritos'}, sem limite`;
  return `${enrolled >= limite_vagas ? 'Lotada: ' : ''}${enrolled} de ${limite_vagas} vagas`;
};
