import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { tSaved } from '@/i18n/t';

export interface EventModality {
  id: number;
  nome: string;
  categoria: string | null;
  tipo_modalidade: string;
  tipo_pontuacao: string | null;
  faixa_etaria: string | null;
  status: string | null;
  limite_vagas: number | null;
  vagas_ocupadas: number | null;
}

/** Todas as modalidades do evento, para as telas da organização e da delegação */
export function useEventModalities(eventId: string) {
  return useQuery({
    queryKey: ['event-modalities', eventId],
    queryFn: async (): Promise<EventModality[]> => {
      const { data, error } = await supabase
        .from('modalidades')
        .select('id, nome, categoria, tipo_modalidade, tipo_pontuacao, faixa_etaria, status, limite_vagas, vagas_ocupadas')
        .eq('evento_id', eventId)
        .order('nome');
      if (error) throw error;
      // A ordem do banco pode pôr "Tênis" depois de "Tiro"
      return data.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    },
    enabled: !!eventId,
  });
}

/** O nome se repete entre o masculino e o feminino: a categoria vai junto */
export const getModalityLabel = ({ nome, categoria }: Pick<EventModality, 'nome' | 'categoria'>) =>
  categoria ? `${nome} (${tSaved(categoria).toLowerCase()})` : nome;

export const isTeamModality = ({ tipo_modalidade }: Pick<EventModality, 'tipo_modalidade'>) => /^coletiv/i.test(tipo_modalidade ?? '');
