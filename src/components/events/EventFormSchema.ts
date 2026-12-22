import { z } from 'zod';
import type { EventInfo } from '@/lib/eventInfo';

const isDate = (value: string) => /^20\d\d-\d\d-\d\d$/.test(value);
const requiredDate = z.string().min(1, 'Escolha a data').refine(isDate, 'Confira a data');
const optionalDate = z.string().refine(value => !value || isDate(value), 'Confira a data');

const feeSchema = z.object({
  valor: z.number({ invalid_type_error: 'Escreva o valor assim: 149,90' }),
  isento: z.boolean(),
  mostra_card: z.boolean(),
  pix_key: z.string(),
  data_limite_inscricao: optionalDate,
  contato_nome: z.string(),
  contato_telefone: z.string(),
  link_formulario: z.string(),
});

export const EMPTY_FEE: z.infer<typeof feeSchema> = {
  valor: 0, isento: false, mostra_card: false, pix_key: '', data_limite_inscricao: '', contato_nome: '', contato_telefone: '', link_formulario: '',
};

export const eventSchema = z.object({
  nome: z.string().trim().min(3, 'Escreva o nome do evento'),
  descricao: z.string().trim().min(10, 'Conte em pelo menos uma frase como é o evento'),
  tipo: z.enum(['estadual', 'nacional', 'internacional', 'regional'], { required_error: 'Escolha o tipo do evento' }),
  data_inicio_inscricao: requiredDate,
  data_fim_inscricao: requiredDate,
  data_inicio_evento: optionalDate,
  data_fim_evento: optionalDate,
  pais: z.string(),
  estado: z.string(),
  cidade: z.string(),
  info: z.object({ place: z.string(), address: z.string(), hostBranch: z.string(), contact: z.string() }),
  status_evento: z.enum(['ativo', 'encerrado', 'suspenso', 'em_teste', 'encerrado_oculto']),
  visibilidade_publica: z.boolean(),
  foto_evento: z.string(),
  selectedBranches: z.array(z.string()).min(1, 'Marque pelo menos uma sede. Sem sede, ninguém consegue se inscrever.'),
  has_scores: z.boolean(),
  has_attendance: z.boolean(),
  fees: z.object({ athlete: feeSchema, audience: feeSchema }),
}).superRefine((data, context) => {
  const require = (isValid: boolean, path: string, message: string) => {
    if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  };
  const { data_inicio_inscricao, data_fim_inscricao, data_inicio_evento, data_fim_evento } = data;
  const lastDay = data_fim_evento || data_inicio_evento;
  require(data_fim_inscricao >= data_inicio_inscricao, 'data_fim_inscricao', 'As inscrições terminam antes de começar');
  require(!data_fim_evento || !!data_inicio_evento, 'data_inicio_evento', 'Escolha também quando o evento começa');
  require(!data_fim_evento || data_fim_evento >= data_inicio_evento, 'data_fim_evento', 'O evento termina antes de começar');
  require(!lastDay || data_fim_inscricao <= lastDay, 'data_fim_inscricao', 'As inscrições terminam depois do evento');
});

// Sem o modo estrito, o zod marca os textos como opcionais
export type EventFormValues = z.infer<typeof eventSchema> & { info: EventInfo };
