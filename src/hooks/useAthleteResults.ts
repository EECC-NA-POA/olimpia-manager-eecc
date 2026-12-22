import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { formatSaved, getHeatLabel, isHeatKey, parseHeat } from '@/lib/scoring';

export interface AthleteResult {
  id: number;
  bateria: string | null;
  valores: { rotulo: string; valor: string }[];
}

export interface ModalityResults {
  modalidadeId: number;
  nome: string;
  resultados: AthleteResult[];
}

/** "tempo_final" → "Tempo final", para campo que saiu do modelo depois do lançamento */
const labelFromKey = (key: string) => {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Resultados lançados para o atleta, lidos das mesmas tabelas da tela do juiz */
export function useAthleteResults(athleteId: string | undefined, eventId: string | null) {
  return useQuery({
    queryKey: ['athlete-results', athleteId, eventId],
    queryFn: async (): Promise<ModalityResults[]> => {
      const { data: scores, error } = await supabase
        .from('pontuacoes')
        .select('id, modalidade_id, modelo_id, tentativas_pontuacao(*)')
        .eq('atleta_id', athleteId!)
        .eq('evento_id', eventId!)
        .order('id');
      if (error) throw error;
      if (scores.length === 0) return [];

      const rows = scores as any[];
      const modalityIds = [...new Set(rows.map(row => row.modalidade_id as number))];
      const modelIds = [...new Set(rows.map(row => row.modelo_id).filter(Boolean))];

      const [modalities, fields] = await Promise.all([
        supabase.from('modalidades').select('id, nome').in('id', modalityIds),
        supabase
          .from('campos_modelo')
          .select('modelo_id, chave_campo, rotulo_campo, tipo_input, obrigatorio, ordem_exibicao, metadados')
          .in('modelo_id', modelIds)
          .order('ordem_exibicao'),
      ]);
      if (modalities.error) throw modalities.error;
      if (fields.error) throw fields.error;

      const toResult = (row: any): AthleteResult => {
        const modelFields = fields.data.filter(field => field.modelo_id === row.modelo_id);
        const order = (key: string) => {
          const index = modelFields.findIndex(field => field.chave_campo === key);
          return index === -1 ? modelFields.length : index;
        };
        const isConfiguration = (key: string) =>
          modelFields.some(field => field.chave_campo === key && field.tipo_input === 'configuration');
        // Edições antigas repetiam o campo em vez de trocar o valor: vale o mais novo
        const attempts = [...new Map((row.tentativas_pontuacao as any[])
          .sort((a, b) => a.id - b.id)
          .map(attempt => [attempt.chave_campo as string, String(attempt.valor_formatado ?? attempt.valor ?? '')])
        )]
          .map(([key, text]) => ({ key, text }))
          .filter(({ text }) => text !== '');
        const heat = parseHeat(attempts.find(({ key }) => isHeatKey(key))?.text);

        return {
          id: row.id,
          bateria: heat ? getHeatLabel(heat) : null,
          valores: attempts
            .filter(({ key }) => !isHeatKey(key) && !isConfiguration(key))
            .sort((a, b) => order(a.key) - order(b.key))
            .map(({ key, text }) => {
              const field = modelFields.find(current => current.chave_campo === key);
              return { rotulo: field?.rotulo_campo ?? labelFromKey(key), valor: field ? formatSaved(field, text) : text };
            }),
        };
      };

      return modalityIds
        .map(modalidadeId => ({
          modalidadeId,
          nome: modalities.data.find(modality => modality.id === modalidadeId)?.nome ?? 'Modalidade',
          resultados: rows
            .filter(row => row.modalidade_id === modalidadeId)
            .map(toResult)
            .filter(result => result.valores.length > 0),
        }))
        .filter(({ resultados }) => resultados.length > 0)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    },
    enabled: !!athleteId && !!eventId,
  });
}
