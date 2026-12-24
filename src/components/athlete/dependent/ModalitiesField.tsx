import type { UseFormReturn } from 'react-hook-form';
import { describeSchedules, getSchedulesForModality, useModalitySchedules } from '@/components/athlete-dashboard/hooks/useModalitySchedules';
import { FormAlert } from '@/components/auth/FormAlert';
import type { DependentRegisterFormData } from '@/components/auth/types/form-types';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { hasLoadFailed } from '@/lib/api/queryStatus';
import { getModalityTitle, hasVacancy } from '@/lib/modalityEligibility';
import type { useChildrenModalities } from './useChildrenModalities';
import { t } from '@/i18n/t';

export const ALL_FULL = t('As modalidades infantis estão sem vagas. Fale com a organização.');

interface ModalitiesFieldProps {
  form: UseFormReturn<DependentRegisterFormData>;
  eventId: string;
  modalities: ReturnType<typeof useChildrenModalities>;
}

export const ModalitiesField = ({ form, eventId, modalities }: ModalitiesFieldProps) => {
  const { forChild, refetch } = modalities;
  // Sem os horários ainda dá para inscrever: só não dizemos o dia
  const { data: schedules } = useModalitySchedules(eventId);

  if (!forChild) {
    if (!hasLoadFailed(modalities)) return <LoadingState />;
    return (
      <FormAlert message={t('Não foi possível carregar as modalidades. Verifique sua internet.')}>
        <Button type="button" variant="outline" className="w-full" onClick={() => refetch()}>{t('Tentar novamente')}</Button>
      </FormAlert>
    );
  }

  const open = forChild.filter(hasVacancy);
  const full = forChild.filter(modality => !hasVacancy(modality));
  if (open.length === 0) {
    return (
      <p className="rounded-lg bg-muted p-3 text-base">
        {full.length > 0 ? ALL_FULL : t('Este evento não tem modalidade infantil para esta criança. Fale com a organização.')}
      </p>
    );
  }

  return (
    <FormField
      control={form.control}
      name="modalidades"
      render={({ field }) => (
        <FormItem>
          <ToggleList
            label={t('Modalidades infantis')}
            options={open.map(modality => ({
              value: modality.id.toString(),
              label: getModalityTitle(modality),
              hint: schedules && describeSchedules(getSchedulesForModality(modality.id, schedules)),
            }))}
            selected={field.value}
            onToggle={(id, isOn) => {
              field.onChange(isOn ? [...field.value, id] : field.value.filter(value => value !== id));
              form.clearErrors('modalidades');
            }}
          />
          {full.length > 0 && <p className="text-base text-muted-foreground">{t`Sem vagas: ${full.map(getModalityTitle).join(', ')}.`}</p>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
