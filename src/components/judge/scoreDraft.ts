import type { Score } from '@/lib/api/scores';
import { getCalculation, parseField, SITUATION_KEY, toInputText } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';

/** O que está escrito na ficha de nota */
export interface ScoreDraft {
  /** Campo do modelo → texto digitado */
  texts: Record<string, string>;
  notes: string;
  /** O motivo, quando não houve resultado. Vazio: falta escolher. Nulo: teve resultado. */
  situation: string | null;
}

/** O resultado calculado não se digita */
export const getTypedFields = (fields: CampoModelo[]) => {
  const result = getCalculation(fields)?.result;
  return fields.filter(field => field !== result);
};

export const toDraft = (fields: CampoModelo[], score: Score | undefined): ScoreDraft => ({
  texts: Object.fromEntries(getTypedFields(fields).map(field => {
    const saved = score?.values[field.chave_campo];
    return [field.chave_campo, saved ? toInputText(field, saved.text) : ''];
  })),
  notes: score?.notes ?? '',
  situation: score?.values[SITUATION_KEY]?.text ?? null,
});

const read = (field: CampoModelo, text: string) => {
  const parsed = parseField(field, text);
  return 'value' in parsed ? parsed.value?.text ?? '' : text;
};

/** ":12,5" e "0:12,5" dizem o mesmo: só conta o que mudaria a nota */
export const isSameDraft = (fields: CampoModelo[], a: ScoreDraft, b: ScoreDraft) =>
  a.situation === b.situation
  && a.notes.trim() === b.notes.trim()
  && (a.situation !== null || getTypedFields(fields).every(field => read(field, a.texts[field.chave_campo] ?? '') === read(field, b.texts[field.chave_campo] ?? '')));
