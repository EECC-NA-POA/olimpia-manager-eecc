import { useState } from 'react';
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

/** De quem é a nota → o que foi digitado. `base`: a nota que estava gravada, no que veio do aparelho. */
type Drafts = Record<string, { draft: ScoreDraft; base?: string }>;

const readDrafts = (key: string): Drafts => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
};

/** Sem espaço ou em aba anônima a ficha funciona do mesmo jeito, só não sobrevive a recarregar */
const writeDrafts = (key: string, drafts: Drafts) => {
  try {
    if (Object.keys(drafts).length > 0) localStorage.setItem(key, JSON.stringify(drafts));
    else localStorage.removeItem(key);
  } catch (error) {
    console.error('Falha ao guardar a nota no aparelho', error);
  }
};

/** O que foi digitado e não foi salvo. Fica no aparelho: recarregar ou sair da modalidade não perde nada. */
export function useScoreDrafts(key: string) {
  const [drafts, setDrafts] = useState(() => readDrafts(key));

  return {
    /** O que veio do aparelho só vale por cima da mesma nota: depois disso ela pode ter sido salva de outro lugar */
    get: (id: string, saved: ScoreDraft) => {
      const typed = drafts[id];
      return typed && (!typed.base || typed.base === JSON.stringify(saved)) ? typed.draft : null;
    },
    set: (id: string, saved: ScoreDraft, draft: ScoreDraft | null) => {
      const change = (base?: string) => ({ [id]: _old, ...rest }: Drafts): Drafts => draft ? { ...rest, [id]: { draft, base } } : rest;
      writeDrafts(key, change(JSON.stringify(saved))(readDrafts(key)));
      setDrafts(change());
    },
  };
}
