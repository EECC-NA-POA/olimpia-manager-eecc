import { useSaveMutation } from '@/hooks/useSaveMutation';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import { updateModalityStatus } from '@/lib/api/modalities';
import { updateExemption, updatePaymentAmount, updatePaymentStatus } from '@/lib/api/payments';
import { getModalityStatusDisplay, getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { formatToCurrency } from '@/utils/formatters';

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
    amount => `Valor salvo: ${formatToCurrency(amount)}`,
    'O valor não foi salvo'
  );

export const useUpdatePaymentStatus = (athleteId: string, eventId: string) =>
  useAthleteUpdate(
    (status: string) => updatePaymentStatus(athleteId, status, eventId),
    status => `Pagamento: ${getPaymentStatusDisplay(status).label.toLowerCase()}`,
    'O pagamento não foi alterado'
  );

export const useUpdateExemption = (athleteId: string, eventId: string) =>
  useAthleteUpdate(
    (reason: string | null) => updateExemption(athleteId, eventId, reason),
    reason => reason === null ? 'Isenção retirada' : 'Isenção registrada',
    'A isenção não foi alterada'
  );

export const useUpdateModalityStatus = () =>
  useAthleteUpdate(
    ({ id, status, reason }: { id: string; status: string; reason: string }) => updateModalityStatus(id, status, reason),
    ({ status }) => `Inscrição: ${getModalityStatusDisplay(status).label.toLowerCase()}`,
    'A inscrição não foi alterada'
  );
