import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { formatSaved, getHeatLabel, isConfirmed, isHeatKey, isHiddenFromAthlete, parseHeat, SITUATION_KEY } from '@/lib/scoring';
import { getModalityLabel } from './useEventModalities';

export interface AthleteResult {
  id: number;
  bateria: string | null;
  /** O juiz já conferiu. Até lá, o resultado pode mudar. */
  conferido: boolean;
  valores: { chave: string; rotulo: string; valor: string }[];
}

export interface ModalityResults {
  modalidadeId: number;
  nome: string;
  resultados: AthleteResult[];
}

const REFRESH_MS = 30_000;

/** "tempo_final" → "Tempo final", para campo que saiu do modelo depois do lançamento */
const labelFromKey = (key: string) => {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Resultados lançados para cada pessoa, lidos das mesmas tabelas da tela do juiz */
async function fetchResults(athleteIds: string[], eventId: string): Promise<Map<string, ModalityResults[]>> {
  const { data: scores, error } = await supabase
    .from('pontuacoes')
    .select('id, atleta_id, modalidade_id, modelo_id, tentativas_pontuacao(*)')
    .in('atleta_id', athleteIds)
    .eq('evento_id', eventId)
    .order('id');
  if (error) throw error;
  if (scores.length === 0) return new Map();

  const rows = scores as any[];
  const modalityIds = [...new Set(rows.map(row => row.modalidade_id as number))];
  const modelIds = [...new Set(rows.map(row => row.modelo_id).filter(Boolean))];

  const [modalities, fields] = await Promise.all([
    supabase.from('modalidades').select('id, nome, categoria').in('id', modalityIds),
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
    // Edições antigas repetiam o campo em vez de trocar o valor: vale o mais novo
    const attempts = [...new Map((row.tentativas_pontuacao as any[])
      .sort((a, b) => a.id - b.id)
      .map(attempt => [attempt.chave_campo as string, {
        value: Number(attempt.valor),
        text: String(attempt.valor_formatado ?? attempt.valor ?? ''),
      }])
    )];
    const heat = parseHeat(attempts.find(([key]) => isHeatKey(key))?.[1].text);

    return {
      id: row.id,
      bateria: heat ? getHeatLabel(heat) : null,
      conferido: isConfirmed(Object.fromEntries(attempts)),
      valores: attempts
        .map(([key, { text }]) => ({ key, text, field: modelFields.find(current => current.chave_campo === key) }))
        .filter(({ key, text, field }) => text !== '' && !isHiddenFromAthlete(key, field?.tipo_input))
        .sort((a, b) => order(a.key) - order(b.key))
        .map(({ key, text, field }) => ({
          chave: key,
          rotulo: key === SITUATION_KEY ? 'Situação' : field?.rotulo_campo ?? labelFromKey(key),
          valor: field ? formatSaved(field, text) : text,
        })),
    };
  };

  return new Map(athleteIds.map(athleteId => {
    const ownRows = rows.filter(row => row.atleta_id === athleteId);
    return [athleteId, modalityIds
      .map(modalidadeId => {
        const modality = modalities.data.find(({ id }) => id === modalidadeId);
        return {
          modalidadeId,
          nome: modality ? getModalityLabel(modality) : 'Modalidade',
          resultados: ownRows
            .filter(row => row.modalidade_id === modalidadeId)
            .map(toResult)
            .filter(result => result.valores.length > 0),
        };
      })
      .filter(({ resultados }) => resultados.length > 0)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))];
  }));
}

/** A tela se atualiza sozinha: quem competiu fica olhando o celular à espera do resultado */
export function useAthleteResults(athleteIds: string[] | undefined, eventId: string | null, isLive: boolean) {
  return useQuery({
    queryKey: ['athlete-results', athleteIds, eventId],
    queryFn: () => fetchResults(athleteIds!, eventId!),
    enabled: !!athleteIds?.length && !!eventId,
    refetchInterval: isLive && REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}
