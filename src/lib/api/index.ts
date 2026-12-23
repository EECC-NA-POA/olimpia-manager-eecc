
export * from './athletes';
export * from './branches';
export * from './modalities';
export * from './payments';
export * from './profiles';
export * from './events';
export * from './representatives';
import { supabase } from '@/lib/supabase';
import type { BranchMoney } from '../../types/api';

// Re-export types so components can still import them from @/lib/api
export type {
  AthleteModality,
  AthleteManagement,
  Branch,
  BranchMoney,
  Event
} from '../../types/api';

/** Valores por sede. `filialIds` undefined = evento inteiro; lista vazia = nenhuma sede. */
export const fetchBranchAnalytics = async (eventId: string | null, filialIds?: string[]): Promise<BranchMoney[]> => {
  if (!eventId || filialIds?.length === 0) return [];

  let query = supabase
    .from('vw_analytics_inscricoes')
    .select('filial_id, valor_total_pago, valor_total_pendente')
    .eq('evento_id', eventId);
  if (filialIds) query = query.in('filial_id', filialIds);
  const { data, error } = await query;
  if (error) throw error;
  return data;
};
