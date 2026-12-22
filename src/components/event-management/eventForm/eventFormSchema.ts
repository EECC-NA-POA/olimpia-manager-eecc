
import { z } from 'zod';
import type { EventInfo } from '@/lib/eventInfo';

// Form schema for event basic information form
export const eventBasicInfoSchema = z.object({
  nome: z.string().min(3, 'Escreva o nome do evento'),
  descricao: z.string().min(10, 'Conte em pelo menos uma frase como é o evento'),
  tipo: z.enum(['estadual', 'nacional', 'internacional', 'regional']),
  info: z.object({ place: z.string(), address: z.string(), hostBranch: z.string(), contact: z.string() }),
  pais: z.string().optional().nullable(),
  estado: z.string().optional().nullable(),
  cidade: z.string().optional().nullable(),
  data_inicio_evento: z.string().optional().nullable(),
  data_fim_evento: z.string().optional().nullable(),
  data_inicio_inscricao: z.string().optional().nullable(),
  data_fim_inscricao: z.string().optional().nullable(),
  status_evento: z.enum(['ativo', 'encerrado', 'suspenso', 'em_teste', 'encerrado_oculto']),
  foto_evento: z.string().optional().nullable(),
  visibilidade_publica: z.boolean().default(true),
  has_scores: z.boolean().default(true),
  has_attendance: z.boolean().default(true),
}).superRefine((data, context) => {
  const checkOrder = (start: string | null | undefined, end: string | null | undefined, path: string, message: string) => {
    if (start && end && end < start) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  };
  checkOrder(data.data_inicio_evento, data.data_fim_evento, 'data_fim_evento', 'O evento termina antes de começar');
  checkOrder(data.data_inicio_inscricao, data.data_fim_inscricao, 'data_fim_inscricao', 'As inscrições terminam antes de começar');
});

export type EventBasicInfoFormValues = z.infer<typeof eventBasicInfoSchema> & { info: EventInfo };
