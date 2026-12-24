import type { ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { type Path, type UseFormReturn, useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/events/eventQuestions';
import { ChoiceList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { formatPhone, onlyDigits } from '@/lib/masks';
import { formatMoneyInput, parseMoney } from '@/lib/money';
import { getPixCodeAmount } from '@/lib/pix';
import { formatToCurrency } from '@/utils/formatters';
import { AnswerDialog } from '../AnswerDialog';
import type { Profile, RegistrationFee } from './types';
import { useSaveFee } from './useSaveFee';
import { rich, t } from '@/i18n/t';

export type FeeQuestionId = 'amount' | 'pix' | 'contact' | 'form' | 'deadline';

interface FeeValues {
  kind: 'free' | 'paid' | null;
  valor: string;
  /** Código do valor novo, pedido quando o de hoje cobra outro valor */
  newCode: string;
  pix_key: string;
  qr_code_codigo: string;
  contato_nome: string;
  contato_telefone: string;
  link_formulario: string;
  data_limite_inscricao: string;
}

const getAmount = ({ kind, valor }: FeeValues) => kind === 'paid' ? parseMoney(valor) : 0;

const isSameAmount = (first: number, second: number) => Math.abs(first - second) < 0.005;

/** O código, ou a imagem do QR, cobra um valor diferente deste? */
export function isCodeOutdated(fee: RegistrationFee | null, amount: number): boolean {
  if (!fee) return false;
  if (!fee.qr_code_codigo) return !!fee.qr_code_image && !isSameAmount(fee.valor, amount);
  const codeAmount = getPixCodeAmount(fee.qr_code_codigo);
  return codeAmount !== null && !isSameAmount(codeAmount, amount);
}

const getSchema = (fee: RegistrationFee | null) => z.object({
  kind: z.enum(['free', 'paid']).nullable(),
  valor: z.string(),
  newCode: z.string(),
  pix_key: z.string(),
  qr_code_codigo: z.string(),
  contato_nome: z.string(),
  contato_telefone: z.string(),
  link_formulario: z.string(),
  data_limite_inscricao: z.string(),
}).superRefine((data, context) => {
  const check = (isValid: boolean, path: keyof FeeValues, message: string) => {
    if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  };
  const amount = getAmount(data as FeeValues);
  check(!!data.kind, 'kind', t('Escolha uma opção'));
  check(data.kind !== 'paid' || !!amount, 'valor', t('Escreva o valor assim: 149,90'));

  const checkCode = (code: string, path: keyof FeeValues, expected: number | null) => {
    const codeAmount = getPixCodeAmount(code.trim());
    check(!code.trim() || code.trim().startsWith('000201'), path, t('Este não é um código PIX copia e cola. Ele começa com 000201.'));
    check(codeAmount === null || !expected || isSameAmount(codeAmount, expected), path,
      t`Este código cobra ${formatToCurrency(codeAmount ?? 0)}, e a taxa é ${formatToCurrency(expected ?? 0)}.`);
  };
  checkCode(data.newCode, 'newCode', amount);
  checkCode(data.qr_code_codigo, 'qr_code_codigo', fee?.valor ?? null);
  check(!amount || !isCodeOutdated(fee, amount) || !!data.newCode.trim() || !!fee?.pix_key, 'newCode',
    t('Cole o código novo. Sem ele e sem chave PIX, a pessoa não tem como pagar.'));

  const phone = onlyDigits(data.contato_telefone);
  check(!phone || (phone.length >= 10 && phone.length <= 15), 'contato_telefone', t('Escreva o número com DDD'));
  check(!data.link_formulario.trim() || /^https?:\/\/\S+\.\S+$/.test(data.link_formulario.trim()), 'link_formulario', t('O link começa com https://'));
  check(!data.data_limite_inscricao || /^20\d\d-\d\d-\d\d$/.test(data.data_limite_inscricao), 'data_limite_inscricao', t('Confira a data'));
});

const textOrNull = (text: string) => text.trim() || null;

interface FeeQuestion {
  title: (isAthlete: boolean) => string;
  hint?: string;
  fields: Path<FeeValues>[];
  hideLabels?: boolean;
  getChanges: (values: FeeValues, fee: RegistrationFee | null) => Partial<RegistrationFee>;
  successText: string;
  render: (form: UseFormReturn<FeeValues>, fee: RegistrationFee | null) => ReactNode;
}

const QUESTIONS: Record<FeeQuestionId, FeeQuestion> = {
  amount: {
    title: isAthlete => isAthlete ? t('Quanto custa para competir?') : t('Quanto custa para assistir?'),
    fields: ['kind', 'valor', 'newCode'],
    successText: t('Valor salvo'),
    getChanges: (values, fee) => {
      const amount = getAmount(values)!;
      return {
        valor: amount,
        isento: !amount,
        // Gratuito não mostra código nenhum: o de hoje fica guardado, para o caso de a taxa voltar
        ...(!!amount && isCodeOutdated(fee, amount) && { qr_code_codigo: textOrNull(values.newCode), qr_code_image: null }),
      };
    },
    render: (form, fee) => <AmountQuestion form={form} fee={fee} />,
  },
  pix: {
    title: () => t('Como a pessoa paga?'),
    fields: ['pix_key', 'qr_code_codigo'],
    successText: t('Dados do PIX salvos'),
    // A imagem do QR é do código antigo
    getChanges: (values, fee) => {
      const code = textOrNull(values.qr_code_codigo);
      return { pix_key: textOrNull(values.pix_key), ...(code !== fee?.qr_code_codigo && { qr_code_codigo: code, qr_code_image: null }) };
    },
    render: form => (
      <>
        <TextField data-autofocus form={form} name="pix_key" label={t('Chave PIX')} />
        <TextField form={form} name="qr_code_codigo" label={t('Código PIX copia e cola, se tiver')} description={t('Com ele, a pessoa paga sem digitar o valor.')} />
      </>
    ),
  },
  contact: {
    title: () => t('Quem responde sobre o pagamento?'),
    hint: t('O nome e o WhatsApp aparecem para quem tem dúvida na hora de pagar.'),
    fields: ['contato_nome', 'contato_telefone'],
    successText: t('Contato salvo'),
    getChanges: values => ({ contato_nome: textOrNull(values.contato_nome), contato_telefone: onlyDigits(values.contato_telefone) || null }),
    render: form => (
      <>
        <TextField data-autofocus form={form} name="contato_nome" label={t('Nome')} />
        <TextField form={form} name="contato_telefone" type="tel" label={t('WhatsApp')} placeholder="(51) 99999-9999" />
      </>
    ),
  },
  form: {
    title: () => t('Para onde a pessoa manda o comprovante?'),
    hint: t('Cole o link do formulário que recebe os comprovantes.'),
    fields: ['link_formulario'],
    hideLabels: true,
    successText: t('Link salvo'),
    getChanges: values => ({ link_formulario: textOrNull(values.link_formulario) }),
    render: form => <TextField data-autofocus form={form} name="link_formulario" type="url" label={t('Link do formulário de comprovante')} placeholder="https://" />,
  },
  deadline: {
    title: () => t('Até que dia dá para pagar?'),
    hint: t('Pode ficar em branco, se não houver prazo.'),
    fields: ['data_limite_inscricao'],
    hideLabels: true,
    successText: t('Prazo salvo'),
    getChanges: values => ({ data_limite_inscricao: values.data_limite_inscricao || null }),
    render: form => <TextField form={form} name="data_limite_inscricao" type="date" label={t('Pagar até')} />,
  },
};

function AmountQuestion({ form, fee }: { form: UseFormReturn<FeeValues>; fee: RegistrationFee | null }) {
  const values = form.watch();
  const amount = getAmount(values);
  const codeAmount = getPixCodeAmount(fee?.qr_code_codigo ?? '') ?? fee?.valor ?? 0;
  return (
    <>
      <FormField
        control={form.control}
        name="kind"
        render={({ field }) => (
          <FormItem>
            <ChoiceList
              isSelection
              label={t('Tem taxa?')}
              choices={[{ value: 'free', label: t('É gratuito') }, { value: 'paid', label: t('Tem um valor') }]}
              value={field.value}
              onPick={field.onChange}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      {values.kind === 'paid' && (
        <TextField data-autofocus form={form} name="valor" label={t('Valor (R$)')} inputMode="decimal" placeholder="149,90" />
      )}
      {!!amount && isCodeOutdated(fee, amount) && (
        <div className="space-y-3 rounded-lg border border-olimpics-orange-primary bg-olimpics-orange-primary/10 p-3">
          <p className="text-base">
            {rich`O código PIX de hoje cobra ${<strong>{formatToCurrency(codeAmount)}</strong>}. Cole aqui o código novo, de ${<strong>{formatToCurrency(amount)}</strong>}, para a pessoa pagar o valor certo.`}
          </p>
          <TextField
            form={form}
            name="newCode"
            label={t('Código PIX copia e cola novo')}
            description={fee?.pix_key ? t`Ainda não tem? Deixe em branco: o código antigo sai e a pessoa paga pela chave ${fee.pix_key}.` : undefined}
          />
        </div>
      )}
    </>
  );
}

interface FeeAnswerDialogProps {
  eventId: string;
  profile: Profile;
  isAthlete: boolean;
  questionId: FeeQuestionId;
  onClose: () => void;
}

/** Uma pergunta sobre a taxa de quem compete ou de quem assiste */
export function FeeAnswerDialog({ eventId, profile, isAthlete, questionId, onClose }: FeeAnswerDialogProps) {
  const { fee } = profile;
  const { title, hint, fields, hideLabels, getChanges, successText, render } = QUESTIONS[questionId];
  const form = useForm<FeeValues>({
    resolver: zodResolver(getSchema(fee)),
    shouldFocusError: false,
    defaultValues: {
      kind: !fee ? null : fee.isento ? 'free' : 'paid',
      valor: fee && !fee.isento ? formatMoneyInput(fee.valor) : '',
      newCode: '',
      pix_key: fee?.pix_key ?? '',
      qr_code_codigo: fee?.qr_code_codigo ?? '',
      contato_nome: fee?.contato_nome ?? '',
      contato_telefone: formatPhone(fee?.contato_telefone ?? null),
      link_formulario: fee?.link_formulario ?? '',
      data_limite_inscricao: fee?.data_limite_inscricao?.slice(0, 10) ?? '',
    },
  });
  const save = useSaveFee<FeeValues>(eventId, profile, values => getChanges(values, fee), successText);

  return (
    <AnswerDialog title={title(isAthlete)} hint={hint} form={form} fields={fields} hideLabels={hideLabels} save={save} onClose={onClose}>
      {render(form, fee)}
    </AnswerDialog>
  );
}
