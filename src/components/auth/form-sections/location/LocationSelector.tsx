
import React, { useCallback, useEffect } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formRow } from '@/lib/utils/form-layout';
import { CountrySelector } from './CountrySelector';
import { StateSelector } from './StateSelector';
import { BranchSelector } from './BranchSelector';
import { useLocationSelection } from '@/hooks/useLocationSelection';

interface LocationSelectorProps {
  form: UseFormReturn<any>;
  disabled?: boolean;
}

export const LocationSelector = ({ form, disabled = false }: LocationSelectorProps) => {
  const {
    countries,
    states,
    branches,
    selectedCountry,
    selectedState,
    setSelectedCountry,
    setSelectedState,
    isLoading,
    hasError,
    refetch,
  } = useLocationSelection('Brasil');

  useEffect(() => {
    if (selectedCountry) {
      form.setValue('country', selectedCountry);
    }
  }, [selectedCountry, form]);

  useEffect(() => {
    if (selectedState) {
      form.setValue('state', selectedState);
    }
  }, [selectedState, form]);

  const handleCountryChange = useCallback((country: string) => {
    setSelectedCountry(country);
    form.setValue('state', '');
    form.setValue('branchId', '');
  }, [form, setSelectedCountry]);

  const handleStateChange = useCallback((state: string) => {
    setSelectedState(state);
    form.setValue('branchId', '');
  }, [form, setSelectedState]);

  // Uma opção só: já vem escolhida
  useEffect(() => {
    if (states.length === 1 && !selectedState) {
      handleStateChange(states[0]);
      form.clearErrors('state');
    }
  }, [states, selectedState, handleStateChange, form]);

  useEffect(() => {
    if (branches.length === 1) {
      form.setValue('branchId', branches[0].id);
      form.clearErrors('branchId');
    }
  }, [branches, form]);

  if (hasError) {
    return (
      <div role="alert" data-form-error className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
        <p className="flex items-start gap-2 text-sm font-medium text-amber-900">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
          Não foi possível carregar as sedes. Verifique sua internet e tente de novo.
        </p>
        <Button type="button" variant="outline" className="w-full" onClick={() => refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className={formRow}>
        <CountrySelector
          form={form}
          countriesList={countries}
          isLoading={isLoading}
          onCountryChange={handleCountryChange}
          disabled={disabled}
        />
      </div>

      <div className={formRow}>
        <StateSelector
          form={form}
          statesList={states}
          isLoading={isLoading}
          onStateChange={handleStateChange}
          disabled={disabled || !selectedCountry}
        />

        <BranchSelector
          form={form}
          branches={branches}
          isLoading={isLoading}
          selectedState={selectedState}
          disabled={disabled || !selectedState}
        />
      </div>
    </>
  );
};
