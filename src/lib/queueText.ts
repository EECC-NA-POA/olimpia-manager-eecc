import type { QueryClient } from '@tanstack/react-query';
import { getModalityLabel, type EventModality } from '@/hooks/useEventModalities';
import type { ScoringModel } from './api/scores';
import type { Team } from './api/teams';
import type { QueueRefusal } from './queueStore';
import type { Doubt, QueuedScore } from './scoreQueue';
import { type FieldValue, getScoringFields, getShownValues, SITUATION_KEY, splitFinal } from './scoring';
import { isBlind } from './votes';
import { getLanguage } from '@/i18n/language';
import { bit, t, tSaved } from '@/i18n/t';

/** O que dizer do que parou na fila. Só com o que a tela já leu: sem internet não há onde perguntar. */
export function describeOwner(queryClient: QueryClient, eventId: string, { modalityId, athleteId, teamId }: Pick<QueuedScore, 'modalityId' | 'athleteId' | 'teamId'>) {
  const model = queryClient.getQueryData<ScoringModel | null>(['scoring-model', modalityId]);
  const modality = queryClient.getQueryData<EventModality[]>(['event-modalities', eventId])?.find(({ id }) => id === modalityId);
  const isHidden = !model || isBlind(model.fields);
  const name = teamId !== null
    ? queryClient.getQueryData<Team[]>(['teams', eventId])?.find(({ id }) => id === teamId)?.name
    : queryClient.getQueryData<{ id: string; name: string }[]>(['numbered-athletes', eventId, modalityId])?.find(({ id }) => id === athleteId)?.name;
  // O jurado que só pode ver o número do trabalho leria aqui de quem ele é. Sem as regras não dá para saber.
  return { model, name: isHidden ? undefined : name, modality: modality && getModalityLabel(modality) };
}

const toText = (values: Record<string, FieldValue | null>, model: ScoringModel | null | undefined): string => {
  const filled = splitFinal(values).map(part => Object.fromEntries(Object.entries(part.values).filter((entry): entry is [string, FieldValue] => !!entry[1]?.text)));
  const shown = filled.flatMap(part => model ? getShownValues(getScoringFields(model.fields), part) : Object.values(part).map(({ text }) => ({ label: '', text })));
  return shown.map(({ label, text }) => shown.length > 1 && label ? `${tSaved(label)}: ${tSaved(text)}` : tSaved(text)).join(', ');
};

/** "Ana já tem 10,70 no sistema. Aqui está 10,50." */
export function describeDoubt(entry: QueuedScore, { now, notes }: Doubt, name: string | undefined, model: ScoringModel | null | undefined): string {
  const owner = name ?? (entry.teamId === null ? t('Esta pessoa') : t('Esta equipe'));
  const saved = toText(now, model);
  if (entry.removed) return t`${owner} já tem ${saved} no sistema, e daqui você apagou outra nota.`;
  if (notes !== undefined && Object.keys(now).length === 0) return t`A observação de ${owner} mudou no sistema: "${notes}". Aqui está "${entry.notes}".`;
  // O motivo de não ter resultado explica por que a marca está vazia aqui
  const reasons = Object.keys(entry.changes).filter(key => key.endsWith(SITUATION_KEY));
  const wanted = toText(Object.fromEntries([...Object.keys(now), ...reasons].map(key => [key, entry.changes[key]])), model);
  return t`${owner} ${saved ? bit`já tem ${saved}` : bit`está sem esta marca`} no sistema. Aqui ${wanted ? bit`está ${wanted}` : bit`ela foi apagada`}.`;
}

/** O motivo fica guardado em português. Em outro idioma, a frase com nome e marca é escrita de novo. */
export function describeRefusal(queryClient: QueryClient, eventId: string, entry: QueuedScore, { doubt, text, name }: QueueRefusal): string {
  if (!doubt || getLanguage() === 'pt-BR') return tSaved(text);
  const owner = describeOwner(queryClient, eventId, entry);
  return describeDoubt(entry, doubt, owner.name ?? name, owner.model);
}
