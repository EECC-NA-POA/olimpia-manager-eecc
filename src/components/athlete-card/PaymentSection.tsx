import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { StatusBadge } from '@/components/dashboard/components/StatusBadge';
import { Button } from '@/components/ui/button';
import type { AthleteManagement } from '@/lib/api';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { formatToCurrency } from '@/utils/formatters';
import { ExemptionDialog } from './ExemptionDialog';
import { type AthletePayment, useAthletePayment } from './hooks/useAthletePayment';
import { useUpdateExemption, useUpdatePaymentAmount, useUpdatePaymentStatus } from './hooks/useAthleteUpdates';
import { usePerson } from './hooks/usePerson';
import { PaymentAmountField } from './PaymentAmountField';
import { PaymentStatusDialog } from './PaymentStatusDialog';
import { toSentence } from '@/lib/planText';
import { bit, t, tSaved } from '@/i18n/t';

/** Mudar o valor, dar ou tirar a isenção, ou a situação para onde o pagamento vai */
type PaymentAction = 'valor' | 'isencao' | 'pendente' | 'confirmado' | 'cancelado';

/** Ações em texto de cada situação. Confirmar é o botão verde de quem ainda não pagou. */
const TEXT_ACTIONS: Record<string, PaymentAction[]> = {
  pendente: ['valor', 'isencao', 'cancelado'],
  confirmado: ['valor', 'pendente', 'cancelado'],
  cancelado: ['valor', 'isencao', 'pendente'],
  isento: ['isencao'],
};

const ACTION_LABELS: Record<PaymentAction, string> = {
  valor: t('Mudar valor'),
  isencao: t('Dar isenção'),
  pendente: t('Voltar para não confirmado'),
  confirmado: t('Confirmar pagamento'),
  cancelado: t('Cancelar pagamento'),
};

/** "R$ 149,90", e se é a taxa do evento ou outro valor */
function getAmountText(amount: number, fee: AthletePayment['taxas_inscricao']) {
  const text = formatToCurrency(amount);
  if (!fee) return { text };
  const feeName = fee.perfil ? t`taxa de ${tSaved(fee.perfil.nome)}` : t('taxa do evento');
  const feeAmount = fee.isento ? 0 : Number(fee.valor);
  if (amount !== feeAmount) return { text, note: t`(a ${feeName} é ${fee.isento ? bit`gratuita` : formatToCurrency(feeAmount)})` };
  return fee.isento ? { text: t`${toSentence(feeName)}: gratuita` } : { text, note: `(${feeName})` };
}

interface PaymentSectionProps {
  athlete: AthleteManagement;
  eventId: string;
  readOnly: boolean;
  canManageExemption: boolean;
}

export function PaymentSection({ athlete, eventId, readOnly, canManageExemption }: PaymentSectionProps) {
  const [action, setAction] = useState<PaymentAction | null>(null);
  const { data: payment, isPending, isError, refetch } = useAthletePayment(athlete.id, eventId);
  const updateStatus = useUpdatePaymentStatus(athlete.id, eventId);
  const updateAmount = useUpdatePaymentAmount(athlete.id, eventId);
  const updateExemption = useUpdateExemption(athlete.id, eventId);
  const { data: grantedBy } = usePerson(canManageExemption ? payment?.isento_por : null);
  const close = () => setAction(null);

  // Sem o registro (nem todo representante lê o de todas as suas sedes), vale a situação da lista
  const status = payment?.isento ? 'isento' : payment?.status || athlete.status_pagamento;
  const isExempt = status === 'isento';
  // Sem valor gravado, vale a taxa. A pergunta diz o mesmo valor que está na tela.
  const fee = payment?.taxas_inscricao;
  const amount = Number(payment?.valor ?? (fee?.isento ? 0 : fee?.valor)) || 0;

  const actions = readOnly ? [] : (TEXT_ACTIONS[status] ?? []).filter(option =>
    option === 'valor' ? payment : option === 'isencao' ? canManageExemption : true
  );

  const renderDetails = () => {
    if (isExempt) {
      const lines = canManageExemption && payment ? [
        grantedBy && t`Isenção dada por ${grantedBy.nome_completo}.`,
        payment.isento_justificativa && t`Motivo: ${payment.isento_justificativa}`,
      ].filter(Boolean) : [];
      return (lines.length > 0 ? lines : [t('Isento: não precisa pagar a taxa.')]).map((line, index) => (
        <p key={index} className="break-words text-sm">{line}</p>
      ));
    }
    if (!payment) return <p className="text-sm text-muted-foreground">{t('O valor deste pagamento não está disponível para você.')}</p>;
    const { text, note } = getAmountText(amount, fee);
    return (
      <p className="font-semibold tabular-nums">
        {text} {note && <span className="text-sm font-normal text-muted-foreground">{note}</span>}
      </p>
    );
  };

  const renderContent = () => {
    if (isPending) return <Loader2 aria-label={t('Carregando')} className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />;
    if (isError && !payment) return <ErrorState compact onRetry={() => refetch()} message={t('Não foi possível carregar o pagamento')} />;
    if (action === 'valor') {
      return (
        <PaymentAmountField
          amount={amount}
          isSaving={updateAmount.isPending}
          onSave={newAmount => updateAmount.mutate(newAmount, { onSuccess: close })}
          onClose={close}
        />
      );
    }
    return (
      <>
        {renderDetails()}
        {!readOnly && ['pendente', 'cancelado'].includes(status) && (
          <Button className="w-full sm:w-auto" onClick={() => setAction('confirmado')}>{ACTION_LABELS.confirmado}</Button>
        )}
        {actions.length > 0 && (
          <div className="-mx-2 flex flex-wrap">
            {actions.map(option => (
              <Button key={option} variant="link" className="px-2" onClick={() => setAction(option)}>
                {isExempt ? t('Tirar isenção') : ACTION_LABELS[option]}
              </Button>
            ))}
          </div>
        )}
      </>
    );
  };

  return (
    <section className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t('Pagamento')}</h3>
        {!isPending && !(isError && !payment) && <StatusBadge {...getPaymentStatusDisplay(status)} />}
      </div>
      {renderContent()}

      {action === 'isencao' && (
        <ExemptionDialog
          athleteName={athlete.nome_atleta}
          amount={amount}
          isExempt={isExempt}
          isSaving={updateExemption.isPending}
          onConfirm={reason => updateExemption.mutate(reason, { onSuccess: close })}
          onClose={close}
        />
      )}
      {(action === 'pendente' || action === 'confirmado' || action === 'cancelado') && (
        <PaymentStatusDialog
          athleteName={athlete.nome_atleta}
          status={action}
          amount={payment ? amount : undefined}
          isSaving={updateStatus.isPending}
          onConfirm={() => updateStatus.mutate(action, { onSettled: close })}
          onClose={close}
        />
      )}
    </section>
  );
}
