import { useSaveMutation } from '@/hooks/useSaveMutation';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import { updateModalityStatus } from '@/lib/api/modalities';
import { updateExemption, updatePaymentAmount, updatePaymentStatus } from '@/lib/api/payments';
import { getModalityStatusDisplay, getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { formatToCurrency } from '@/utils/formatters';
import { t } from '@/i18n/t';

const useAthleteUpdate = <T,>(update: (variables: T) => Promise<void>, getSuccessText: (variables: T) => string, errorText: string) =>
  useSaveMutation({
    save: update,
    getSuccessText,
    errorText,
    refresh: queryClient => Promise.all([
      invalidateEnrollments(queryClient),
      queryClient.invalidateQueries({ queryKey: ['payment-amount'] }),
    ]),
  });

export const useUpdatePaymentAmount = (athleteId: string, eventId: string) =>
  useAthleteUpdate(
    (amount: number) => updatePaymentAmount(athleteId, amount, eventId),
    amount => t`Valor salvo: ${formatToCurrency(amount)}`,
    t('O valor não foi salvo')
  );

export const useUpdatePaymentStatus = (athleteId: string, eventId: string) =>
  useAthleteUpdate(
    (status: string) => updatePaymentStatus(athleteId, status, eventId),
    status => t`Pagamento: ${getPaymentStatusDisplay(status).label.toLowerCase()}`,
    t('O pagamento não foi alterado')
  );

export const useUpdateExemption = (athleteId: string, eventId: string) =>
  useAthleteUpdate(
    (reason: string | null) => updateExemption(athleteId, eventId, reason),
    reason => reason === null ? t('Isenção retirada') : t('Isenção registrada'),
    t('A isenção não foi alterada')
  );

export const useUpdateModalityStatus = () =>
  useAthleteUpdate(
    ({ id, status, reason }: { id: string; status: string; reason: string }) => updateModalityStatus(id, status, reason),
    ({ status }) => t`Inscrição: ${getModalityStatusDisplay(status).label.toLowerCase()}`,
    t('A inscrição não foi alterada')
  );
