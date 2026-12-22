/**
 * Hook para seleção de localização (País → Estado → Filial) na tela de cadastro.
 * Usa publicFetch (sem Authorization header) pois a anon key do servidor
 * não é um JWT padrão e o cliente Supabase JS seria rejeitado pelo PostgREST.
 */

import { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { publicFetch } from '@/lib/api/publicFetch';

interface Branch {
    id: string;
    nome: string;
    cidade: string;
    estado: string;
    pais: string;
}

interface UseLocationSelectionReturn {
    countries: string[];
    states: string[];
    branches: Branch[];
    selectedCountry: string;
    selectedState: string;
    setSelectedCountry: (country: string) => void;
    setSelectedState: (state: string) => void;
    isLoading: boolean;
    hasError: boolean;
    refetch: () => void;
}

const fetchBranches = (): Promise<Branch[]> =>
    publicFetch<Branch>('filiais', {
        select: 'id,nome,cidade,estado,pais',
        order: 'nome.asc',
    });

export const useLocationSelection = (defaultCountry: string = 'Brasil'): UseLocationSelectionReturn => {
    const [selectedCountry, setSelectedCountryState] = useState<string>(defaultCountry);
    const [selectedState, setSelectedStateState] = useState<string>('');

    const { data: allBranches = [], isPending, isError, refetch } = useQuery({
        queryKey: ['all-branches-for-location'],
        queryFn: fetchBranches,
        staleTime: 5 * 60_000,
        // Sem internet, falha logo e mostra o aviso, em vez de esperar calado a rede voltar
        networkMode: 'always',
        retry: 2,
        retryDelay: 1_500,
        refetchOnReconnect: true,
        // Servidor fora do ar: tenta de novo sozinho, sem a pessoa precisar recarregar
        refetchInterval: (query) => (query.state.status === 'error' ? 30_000 : false),
        refetchIntervalInBackground: false,
    });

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
