import type { UseFormReturn } from 'react-hook-form';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { parseMoney } from '@/lib/money';
import { formatToCurrency } from '@/utils/formatters';
import type { EventFormValues, FeeValues } from './EventFormSchema';
import { TextField } from './eventQuestions';

export type FeeKey = keyof EventFormValues['fees'];
type FeeKind = NonNullable<FeeValues['kind']>;

const PAYMENT_FIELDS = ['pix_key', 'contato_nome', 'contato_telefone', 'link_formulario'] as const;

export const isPaid = ({ fees }: EventFormValues, key: FeeKey) => fees[key].kind === 'paid';
/** Quem assiste paga para a mesma chave de quem compete, quando ela existe */
export const asksAudiencePayment = (values: EventFormValues) => isPaid(values, 'audience') && !isPaid(values, 'athlete');

/** O que vai para `taxas_inscricao` */
export function resolveFee(values: EventFormValues, key: FeeKey) {
  const { athlete } = values.fees;
  const fee = key === 'audience' && values.fees.audience.kind === 'same' ? athlete : values.fees[key];
  const amount = fee.kind === 'paid' ? parseMoney(fee.valor) : null;
  if (!amount) return { valor: 0, isento: true };

  const payment = athlete.kind === 'paid' ? athlete : fee;
  return {
    valor: amount,
    isento: false,
    ...Object.fromEntries(PAYMENT_FIELDS.map(name => [name, payment[name].trim() || null])),
  };
}

export function describeFee(values: EventFormValues, key: FeeKey): string {
  if (!values.fees[key].kind) return '';
  const { valor, isento } = resolveFee(values, key);
  return isento ? 'Gratuito' : formatToCurrency(valor);
}

export const describePayment = ({ fees }: EventFormValues, key: FeeKey) =>
  PAYMENT_FIELDS.map(name => fees[key][name].trim()).filter(Boolean).join('\n');

interface FeeQuestionProps {
  form: UseFormReturn<EventFormValues>;
  feeKey: FeeKey;
}

export function FeeKindQuestion({ form, feeKey, answer }: FeeQuestionProps & { answer: (apply: () => void) => void }) {
  const values = form.watch();
  const kind = values.fees[feeKey].kind;
  const canRepeat = feeKey === 'audience' && isPaid(values, 'athlete');
  const choices: Choice<FeeKind>[] = [
    { value: 'free', label: 'É gratuito' },
    ...(canRepeat ? [{ value: 'same' as const, label: 'O mesmo valor de quem compete', hint: describeFee(values, 'athlete') }] : []),
    { value: 'paid', label: canRepeat ? 'Tem outro valor' : 'Tem um valor' },
  ];
  return (
    <FormField
      control={form.control}
      name={`fees.${feeKey}.kind`}
      render={({ field }) => (
        <FormItem>
          <ChoiceList
            label={feeKey === 'athlete' ? 'Valor para competir' : 'Valor para assistir'}
            choices={choices}
            value={kind === 'same' && !canRepeat ? 'free' : kind}
            onPick={value => answer(() => field.onChange(value))}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export const FeeAmountQuestion = ({ form, feeKey }: FeeQuestionProps) => (
  <TextField form={form} name={`fees.${feeKey}.valor`} label="Valor (R$)" inputMode="decimal" placeholder="149,90" />
);

export const PaymentQuestion = ({ form, feeKey }: FeeQuestionProps) => (
  <>
    <TextField form={form} name={`fees.${feeKey}.pix_key`} label="Chave PIX" />
    <TextField form={form} name={`fees.${feeKey}.contato_nome`} label="Quem responde sobre o pagamento" placeholder="Nome" />
    <TextField form={form} name={`fees.${feeKey}.contato_telefone`} type="tel" label="WhatsApp dessa pessoa" placeholder="(51) 99999-9999" />
    <TextField form={form} name={`fees.${feeKey}.link_formulario`} type="url" label="Link do formulário de comprovante" placeholder="https://" />
  </>
);
