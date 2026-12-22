import { Loader2 } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import type { AthleteManagement } from '@/lib/api';
import { formatToCurrency } from '@/utils/formatters';
import { ExemptionControl } from './ExemptionControl';
import { useAthletePayment } from './hooks/useAthletePayment';
import { useUpdateExemption, useUpdatePaymentAmount, useUpdatePaymentStatus } from './hooks/useAthleteUpdates';
import { PaymentAmountField } from './PaymentAmountField';
import { PaymentStatusControls } from './PaymentStatusControls';

interface PaymentSectionProps {
  athlete: AthleteManagement;
  eventId: string;
  readOnly: boolean;
  canManageExemption: boolean;
}

export function PaymentSection({ athlete, eventId, readOnly, canManageExemption }: PaymentSectionProps) {
  const { data: payment, isPending, isError, refetch } = useAthletePayment(athlete.id, eventId);
  const updateStatus = useUpdatePaymentStatus(athlete.id, eventId);
  const updateAmount = useUpdatePaymentAmount(athlete.id, eventId);
  const updateExemption = useUpdateExemption(athlete.id, eventId);
  const isSaving = updateStatus.isPending || updateAmount.isPending || updateExemption.isPending;

  const renderContent = () => {
    if (isPending) return <Loader2 aria-label="Carregando" className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />;
    if (isError && !payment) return <ErrorState compact onRetry={() => refetch()} message="Não foi possível carregar o pagamento" />;

    const fee = payment?.taxas_inscricao;
    const feeAmount = Number(fee?.valor) || undefined;
    // Sem o registro (nem todo representante lê o de todas as suas sedes), vale a situação da lista
    const status = payment?.status || athlete.status_pagamento;
    const isExempt = !!payment?.isento || status === 'isento';

    return (
      <>
        {!isExempt && (
          <>
            <PaymentStatusControls
              athleteName={athlete.nome_atleta}
              status={status}
              amount={Number(payment?.valor) || feeAmount}
              disabled={readOnly || isSaving}
              isSaving={updateStatus.isPending}
              onChange={updateStatus.mutateAsync}
            />
            {payment ? (
              <PaymentAmountField
                amount={Number(payment.valor) || 0}
                feeAmount={feeAmount}
                disabled={readOnly}
                isSaving={updateAmount.isPending}
                onSave={updateAmount.mutate}
              />
            ) : (
              <p className="text-sm text-muted-foreground">O valor deste pagamento não está disponível para você.</p>
            )}
          </>
        )}
        {fee && (
          <p className="text-sm text-muted-foreground">
            Taxa do evento{fee.perfil && ` para ${fee.perfil.nome}`}: {fee.isento ? 'gratuita' : formatToCurrency(Number(fee.valor))}
          </p>
        )}
        {canManageExemption ? (
          <ExemptionControl
            athleteName={athlete.nome_atleta}
            payment={payment}
            isExempt={isExempt}
            isSaving={isSaving}
            onChange={updateExemption.mutateAsync}
          />
        ) : (
          isExempt && <p className="text-sm font-medium text-blue-900">Isento: não precisa pagar a taxa.</p>
        )}
      </>
    );
  };

  return (
    <section className="space-y-3">
      <h3 className="text-base font-semibold">Pagamento</h3>
      {renderContent()}
    </section>
  );
}
