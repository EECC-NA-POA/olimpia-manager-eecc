import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import { updateModalityStatus } from '@/lib/api/modalities';
import { updateExemption, updatePaymentAmount, updatePaymentStatus } from '@/lib/api/payments';
import { getModalityStatusDisplay, getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { formatToCurrency } from '@/utils/formatters';

/** Grava, avisa e só termina depois que as listas mostram a mudança */
const useAthleteUpdate = <T,>(update: (variables: T) => Promise<void>, getSuccessText: (variables: T) => string, errorText: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: update,
    onSuccess: (_, variables) => {
      toast.success(getSuccessText(variables));
      return Promise.all([
        invalidateEnrollments(queryClient),
        queryClient.invalidateQueries({ queryKey: ['payment-amount'] }),
      ]);
    },
    onError: error => {
      console.error(errorText, error);
      toast.error(errorText, { description: getActionErrorDescription(error) });
    },
  });
};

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
