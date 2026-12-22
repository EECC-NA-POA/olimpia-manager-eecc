import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { updatePaymentAmount } from '@/lib/api/payments';
import { formatToCurrency } from '@/utils/formatters';

export const useUpdatePaymentAmount = (athleteId: string, eventId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (amount: number) => updatePaymentAmount(athleteId, amount, eventId),
    onSuccess: (_, amount) => {
      toast.success(`Valor salvo: ${formatToCurrency(amount)}`);
      queryClient.invalidateQueries({ queryKey: ['branch-analytics', eventId] });
      return queryClient.invalidateQueries({ queryKey: ['payment-amount', athleteId, eventId] });
    },
    onError: (error) => {
      console.error('Error updating payment amount:', error);
      toast.error('O valor não foi salvo', { description: 'Confira a internet e tente de novo.' });
    },
  });
};
