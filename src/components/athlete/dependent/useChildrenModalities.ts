import type { UseFormReturn } from 'react-hook-form';
import { useAvailableModalities } from '@/components/athlete-dashboard/hooks/useAvailableModalities';
import type { DependentRegisterFormData } from '@/components/auth/types/form-types';
import { hasVacancy, isListedModality, matchesAthlete } from '@/lib/modalityEligibility';

/** Modalidades infantis abertas no evento e, delas, as que servem para a criança do formulário */
export function useChildrenModalities(eventId: string, form: UseFormReturn<DependentRegisterFormData>) {
  const query = useAvailableModalities(eventId);
  const genero = form.watch('genero');

  const all = query.data?.filter(modality => modality.faixa_etaria === 'infantil' && isListedModality(modality));
  const forChild = all?.filter(modality => matchesAthlete(modality, { genero }));
  const openIds = forChild?.filter(hasVacancy).map(({ id }) => id.toString());

  return { ...query, all, forChild, openIds };
}
