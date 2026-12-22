import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { fetchByIds } from '@/lib/api/fetchAllPages';

/** Datas de nascimento, só para avisar quando a idade não combina com a modalidade. Se falhar, fica sem aviso. */
export function useBirthDates(athleteIds: string[]) {
  return useQuery({
    queryKey: ['birth-dates', athleteIds],
    queryFn: async () => {
      const people = await fetchByIds<{ id: string; data_nascimento: string | null }>(athleteIds, (ids, from, to) =>
        supabase.from('usuarios').select('id, data_nascimento').in('id', ids).order('id').range(from, to)
      );
      return Object.fromEntries(people.map(({ id, data_nascimento }) => [id, data_nascimento]));
    },
    enabled: athleteIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
}
