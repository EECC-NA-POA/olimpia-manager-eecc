import { format } from 'date-fns';
import { z } from 'zod';
import { EMPTY_EVENT_INFO, type EventInfo } from '@/lib/eventInfo';
import { parseMoney } from '@/lib/money';
import type { Branch } from '@/types/api';
import { t } from '@/i18n/t';

const feeSchema = z.object({
  /** "same": quem assiste paga o mesmo que quem compete */
  kind: z.enum(['free', 'paid', 'same']).nullable(),
  /** Como foi digitado, com vírgula */
  valor: z.string(),
  pix_key: z.string(),
  contato_nome: z.string(),
  contato_telefone: z.string(),
  link_formulario: z.string(),
});

const isDate = (value: string) => /^20\d\d-\d\d-\d\d$/.test(value);

/**
 * Os tipos aqui aceitam tudo em branco e as regras ficam no superRefine: o zod só
 * chega nele quando os tipos passam, e cada pergunta é conferida antes de as outras existirem.
 */
export const eventSchema = z.object({
  nome: z.string(),
  descricao: z.string(),
  tipo: z.enum(['regional', 'estadual', 'nacional', 'internacional']).nullable(),
  data_inicio_inscricao: z.string(),
  data_fim_inscricao: z.string(),
  data_inicio_evento: z.string(),
  data_fim_evento: z.string(),
  pais: z.string(),
  estado: z.string(),
  cidade: z.string(),
  info: z.object({ place: z.string(), address: z.string(), hostBranch: z.string(), contact: z.string() }),
  status_evento: z.enum(['ativo', 'encerrado', 'suspenso', 'em_teste', 'encerrado_oculto']),
  visibilidade_publica: z.boolean(),
  foto_evento: z.string(),
  selectedBranches: z.array(z.string()),
  has_scores: z.boolean(),
  has_attendance: z.boolean(),
  fees: z.object({ athlete: feeSchema, audience: feeSchema }),
}).superRefine((data, context) => {
  const check = (isValid: boolean, path: string, message: string) => {
    if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: path.split('.'), message });
  };
  const { data_inicio_inscricao: opens, data_fim_inscricao: closes, data_inicio_evento: starts, data_fim_evento: ends } = data;
  const lastDay = ends || starts;

  check(data.nome.trim().length >= 3, 'nome', t('Escreva o nome do evento'));
  check(!!data.tipo, 'tipo', t('Escolha uma opção'));
  check(data.descricao.trim().length >= 10, 'descricao', t('Conte em pelo menos uma frase como é o evento'));

  check(!starts || isDate(starts), 'data_inicio_evento', t('Confira a data'));
  check(!ends || isDate(ends), 'data_fim_evento', t('Confira a data'));
  check(!ends || !!starts, 'data_inicio_evento', t('Escolha também quando começa'));
  check(!ends || !starts || ends >= starts, 'data_fim_evento', t('O evento termina antes de começar'));

  check(isDate(opens), 'data_inicio_inscricao', opens ? t('Confira a data') : t('Escolha a data'));
  check(isDate(closes), 'data_fim_inscricao', closes ? t('Confira a data') : t('Escolha a data'));
  if (isDate(opens) && isDate(closes)) {
    check(closes >= opens, 'data_fim_inscricao', t('As inscrições terminam antes de começar'));
    check(!lastDay || closes <= lastDay, 'data_fim_inscricao', t('As inscrições terminam depois do evento'));
  }

  check(data.selectedBranches.length > 0, 'selectedBranches', t('Marque pelo menos uma sede. Sem sede, ninguém consegue se inscrever.'));
  (['athlete', 'audience'] as const).forEach(key => {
    const { kind, valor } = data.fees[key];
    check(!!kind, `fees.${key}.kind`, t('Escolha uma opção'));
    check(kind !== 'paid' || !!parseMoney(valor), `fees.${key}.valor`, t('Escreva o valor assim: 149,90'));
  });
});

// Sem o modo estrito, o zod marca os textos como opcionais
export type EventFormValues = z.infer<typeof eventSchema> & { info: EventInfo };
export type FeeValues = EventFormValues['fees']['athlete'];

const EMPTY_FEE: FeeValues = {
  kind: null, valor: '', pix_key: '', contato_nome: '', contato_telefone: '', link_formulario: '',
};

/** Evento novo: a sede de quem cria já vem marcada, com a cidade dela */
export const getNewEventValues = (ownBranch?: Branch): EventFormValues => ({
  nome: '',
  descricao: '',
  tipo: null,
  data_inicio_inscricao: format(new Date(), 'yyyy-MM-dd'),
  data_fim_inscricao: '',
  data_inicio_evento: '',
  data_fim_evento: '',
  pais: 'Brasil',
  estado: ownBranch?.estado ?? '',
  cidade: ownBranch?.cidade ?? '',
  info: { ...EMPTY_EVENT_INFO, hostBranch: ownBranch?.nome ?? '' },
  status_evento: 'ativo',
  visibilidade_publica: true,
  foto_evento: '',
  selectedBranches: ownBranch ? [ownBranch.id] : [],
  has_scores: true,
  has_attendance: true,
  fees: { athlete: { ...EMPTY_FEE }, audience: { ...EMPTY_FEE } },
});
