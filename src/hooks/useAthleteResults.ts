import { useQuery } from '@tanstack/react-query';
import { fetchByIds, withoutRefused } from '@/lib/api/fetchAllPages';
import { type AthleteScore, fetchAthleteScores } from '@/lib/api/scores';
import { type GameField, readGameKeys } from '@/lib/gameKeys';
import { isWoman } from '@/lib/gender';
import { chooseScore, isFinal } from '@/lib/heats';
import { describeJump, formatBar } from '@/lib/heights';
import { describePlace, getPlanText, toSentence } from '@/lib/planText';
import { formatSaved, getPlacementRule, getTimeField, isConfirmed, isHiddenFromAthlete, LANE_KEY, parseHeightKey, SITUATION_KEY } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type EventModality, getModalityLabel } from './useEventModalities';
import { t, tSaved } from '@/i18n/t';

export interface AthleteResult {
  id: string;
  /** "Bateria 2, raia 4" */
  lugar: string;
  /** O juiz já conferiu. Até lá, o resultado pode mudar. */
  conferido: boolean;
  valores: { chave: string; rotulo: string; valor: string }[];
}

export interface ModalityResults {
  modality: Pick<EventModality, 'id' | 'nome' | 'categoria' | 'tipo_modalidade' | 'tipo_pontuacao' | 'faixa_etaria'>;
  /** As regras da pontuação, com a montagem, na ordem da ficha */
  fields: CampoModelo[];
  /** As notas que valem, da mais antiga para a mais nova */
  scores: AthleteScore[];
  /** O que a pessoa lê quando a modalidade não tem desenho próprio */
  resultados: AthleteResult[];
}

const REFRESH_MS = 30_000;

/** "tempo_final" → "Tempo final", para campo que saiu do modelo depois do lançamento */
const labelFromKey = (key: string) => {
  const bar = parseHeightKey(key);
  if (bar) return formatBar(bar);
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Dois juízes na mesma prova de tempo: vale uma nota na bateria e uma na final. Nas outras, a nota de cada um conta. */
const pickScores = (scores: AthleteScore[], fields: CampoModelo[]) =>
  getTimeField(fields)
    ? [scores.filter(score => !isFinal(score)), scores.filter(isFinal)].filter(({ length }) => length > 0).map(chooseScore)
    : scores;

function toResult({ id, prefix, heat, values }: AthleteScore, fields: CampoModelo[]): AthleteResult {
  // Primeiro o que decide a prova: a melhor marca, e não a 1ª tentativa
  const mainKey = getPlacementRule(fields)?.key;
  const order = (key: string) => {
    if (key === mainKey) return -1;
    const index = fields.findIndex(field => field.chave_campo === key);
    return index === -1 ? fields.length : index;
  };
  return {
    id: `${id}${prefix}`,
    // A nota não sabe quantas vezes houve: diz sempre qual foi
    lugar: toSentence(describePlace(getPlanText(fields), { heat, lane: Number(values[LANE_KEY]?.text) || null }, Infinity)),
    conferido: isConfirmed(values),
    valores: Object.entries(values)
      .map(([key, { text }]) => ({ key, text: parseHeightKey(key) ? describeJump(text) ?? '' : text, field: fields.find(current => current.chave_campo === key) }))
      .filter(({ key, text, field }) => text !== '' && !isHiddenFromAthlete(key, field))
      .sort((a, b) => order(a.key) - order(b.key))
      .map(({ key, text, field }) => ({
        chave: key,
        rotulo: key === SITUATION_KEY ? t('Situação') : tSaved(field?.rotulo_campo ?? labelFromKey(key)),
        valor: tSaved(field ? formatSaved(field, text) : text),
      })),
  };
}

const GAME_LABELS: [GameField, string][] = [['resultado', t('Resultado')], ['situacao', t('Situação')], ['placar', t('Placar')], ['equipe', t('Equipe')], ['adversario', t('Adversário')]];

/** Um resultado por jogo ou rodada, para quando as regras não vieram e não há como desenhar */
const listGames = ({ id, values }: AthleteScore): AthleteResult[] =>
  [...readGameKeys(values)].sort(([a], [b]) => b - a).map(([number, game]) => ({
    id: `${id}j${number}`,
    lugar: game.lugar ? tSaved(game.lugar.text) : t`Jogo ${number}`,
    conferido: game.conferida?.value === 1,
    valores: GAME_LABELS.flatMap(([chave, rotulo]) => game[chave]?.text ? [{ chave, rotulo, valor: tSaved(game[chave]!.text) }] : []),
  }));

/** Resultados lançados para cada pessoa, lidos das mesmas tabelas da tela do juiz */
async function fetchResults(athleteIds: string[], eventId: string): Promise<Map<string, ModalityResults[]>> {
  const scores = await fetchAthleteScores(eventId, athleteIds);
  if (scores.length === 0) return new Map();
  const modalityIds = [...new Set(scores.map(({ modalityId }) => modalityId))];

  // O nome e as regras só completam: se o banco recusar, o resultado aparece mesmo assim
  const [modalities, fields] = await Promise.all([
    withoutRefused(fetchByIds<ModalityResults['modality']>(modalityIds.map(String), (ids, from, to) =>
      supabase.from('modalidades').select('id, nome, categoria, tipo_modalidade, tipo_pontuacao, faixa_etaria').in('id', ids).order('id').range(from, to)
    )),
    withoutRefused(fetchByIds<CampoModelo>(scores.map(({ modelId }) => modelId && String(modelId)), (ids, from, to) =>
      supabase.from('campos_modelo').select('*').in('modelo_id', ids).order('ordem_exibicao').order('id').range(from, to)
    )),
  ]);

  return new Map(athleteIds.map(athleteId => [
    athleteId,
    modalityIds
      .map((id): ModalityResults => {
        const getFields = (modelId?: number | null): CampoModelo[] => fields.filter(field => field.modelo_id === modelId);
        const own = scores.filter(score => score.athleteId === athleteId && score.modalityId === id);
        const ownFields = getFields(own.at(-1)?.modelId);
        const valid = pickScores(own, ownFields);
        return {
          modality: modalities.find(modality => modality.id === id) ?? { id, nome: t('Modalidade'), categoria: null, tipo_modalidade: null, tipo_pontuacao: null, faixa_etaria: null },
          fields: ownFields,
          scores: valid,
          resultados: valid.flatMap(score => [toResult(score, getFields(score.modelId)), ...listGames(score)]).filter(({ valores }) => valores.length > 0),
        };
      })
      .filter(({ scores: { length } }) => length > 0)
      .sort((a, b) => getModalityLabel(a.modality).localeCompare(getModalityLabel(b.modality), 'pt-BR')),
  ]));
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

/** Só escolhe quem aparece no desenho: é lido uma vez, e o resultado não espera por ele */
export function useAthleteGenders(athleteIds: string[] | undefined) {
  return useQuery({
    queryKey: ['athlete-genders', athleteIds],
    queryFn: async () => {
      const { data, error } = await supabase.from('usuarios').select('id, genero').in('id', athleteIds!);
      if (error) throw error;
      return new Map(data.map(({ id, genero }) => [id, isWoman(genero)]));
    },
    enabled: !!athleteIds?.length,
    staleTime: Infinity,
  });
}
