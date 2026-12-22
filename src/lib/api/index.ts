
export * from './athletes';
export * from './branches';
export * from './modalities';
export * from './payments';
export * from './profiles';
export * from './events';
export * from './representatives';
import { supabase } from '@/lib/supabase';

// Re-export types so components can still import them from @/lib/api
export type {
  AthleteModality,
  AthleteManagement,
  Branch,
  BranchAnalytics,
  Event
} from '../../types/api';

export interface PaymentStatus {
  status_pagamento: string;
  quantidade: number;
}

export const fetchBranchAnalytics = async (eventId: string | null, filialIds?: string[]) => {
  if (!eventId) return [];
  // undefined = sem filtro (organizador); lista vazia = nenhuma filial
  if (filialIds && filialIds.length === 0) return [];

  try {
    console.log('fetchBranchAnalytics called with eventId:', eventId, 'filialIds:', filialIds);

    // Query the analytics view - make sure we always filter by event_id
    let query = supabase
      .from('vw_analytics_inscricoes')
      .select('*');

    // Apply event filter - this is now essential since our view has evento_id
    query = query.eq('evento_id', eventId);

    // Apply filial filter only if provided (for delegation view)
    if (filialIds && filialIds.length > 0) {
      console.log('Applying filial filter with IDs:', filialIds);
      query = query.in('filial_id', filialIds);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching analytics:', error);
      throw error;
    }

    console.log('Raw analytics data received:', data);

    if (!data || data.length === 0) {
      return [];
    }

    // Process the data to ensure JSON fields are properly parsed
    const processedData = data.map(item => {
      // Helper function to safely parse JSON fields
      const parseJsonField = (field: any) => {
        if (typeof field === 'string') {
          try {
            return JSON.parse(field);
          } catch (e) {
            console.warn(`Failed to parse JSON field:`, field);
            return [];
          }
        }
        return field || [];
      };

      // Parse all JSON fields
      return {
        ...item,
        modalidades_populares: parseJsonField(item.modalidades_populares),
        total_inscritos_por_status: parseJsonField(item.total_inscritos_por_status),
        inscritos_por_status_pagamento: parseJsonField(item.inscritos_por_status_pagamento),
        ranking_filiais: parseJsonField(item.ranking_filiais) || [{ total_pontos: 0 }],
        atletas_por_categoria: parseJsonField(item.atletas_por_categoria),
        media_pontuacao_por_modalidade: parseJsonField(item.media_pontuacao_por_modalidade),
        registros_por_filial: parseJsonField(item.registros_por_filial) || []
      };
    });

    console.log('Processed analytics data:', processedData);
    return processedData;
  } catch (error) {
    console.error('Error in fetchBranchAnalytics:', error);
    throw error;
  }
};
