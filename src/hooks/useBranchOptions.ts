import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { AthleteManagement } from '@/types/api';

export interface BranchOption {
  id: string;
  nome: string;
}

/** Sedes da delegação, com nome */
export function useBranchesByIds(ids: string[]) {
  return useQuery({
    queryKey: ['branches-by-id', ids.join(',')],
    queryFn: async (): Promise<BranchOption[]> => {
      const { data, error } = await supabase.from('filiais').select('id, nome').in('id', ids).order('nome');
      if (error) throw error;
      return data;
    },
  });
}

/** Sedes que têm gente na lista */
export const getAthleteBranches = (athletes: AthleteManagement[]): BranchOption[] => {
  const names = new Map(athletes.filter(({ filial_id }) => filial_id).map(({ filial_id, filial_nome }) => [filial_id, filial_nome]));
  return [...names]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
};
