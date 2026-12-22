/**
 * Hook para seleção de localização (País → Estado → Filial) na tela de cadastro.
 */

import { useState, useMemo, useCallback } from 'react';
import type { PublicBranch } from '@/lib/publicEvents';
import { usePublicBranches } from './usePublicBranches';

interface UseLocationSelectionReturn {
    countries: string[];
    states: string[];
    branches: PublicBranch[];
    selectedCountry: string;
    selectedState: string;
    setSelectedCountry: (country: string) => void;
    setSelectedState: (state: string) => void;
    isLoading: boolean;
    hasError: boolean;
    refetch: () => void;
}

export const useLocationSelection = (defaultCountry: string = 'Brasil'): UseLocationSelectionReturn => {
    const [selectedCountry, setSelectedCountryState] = useState<string>(defaultCountry);
    const [selectedState, setSelectedStateState] = useState<string>('');

    const { data: allBranches = [], isPending, isError, refetch } = usePublicBranches();

    const countries = useMemo(() => {
        const unique = [...new Set(allBranches.map(b => b.pais || 'Brasil'))].sort();
        const idx = unique.indexOf('Brasil');
        if (idx > 0) { unique.splice(idx, 1); unique.unshift('Brasil'); }
        return unique;
    }, [allBranches]);

    const states = useMemo(() => {
        if (!selectedCountry) return [];
        return [...new Set(
            allBranches.filter(b => (b.pais || 'Brasil') === selectedCountry).map(b => b.estado)
        )].filter(Boolean).sort() as string[];
    }, [allBranches, selectedCountry]);

    const branches = useMemo(() => {
        if (!selectedState) return [];
        return allBranches.filter(
            b => (b.pais || 'Brasil') === selectedCountry && b.estado === selectedState
        );
    }, [allBranches, selectedCountry, selectedState]);

    const setSelectedCountry = useCallback((country: string) => {
        setSelectedCountryState(country);
        setSelectedStateState('');
    }, []);

    const setSelectedState = useCallback((state: string) => {
        setSelectedStateState(state);
    }, []);

    return {
        countries,
        states,
        branches,
        selectedCountry,
        selectedState,
        setSelectedCountry,
        setSelectedState,
        isLoading: isPending,
        hasError: isError && allBranches.length === 0,
        refetch,
    };
};
