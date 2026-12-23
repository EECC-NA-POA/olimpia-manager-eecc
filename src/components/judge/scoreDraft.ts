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

/** De quem é a nota → o que foi digitado, e a nota que estava gravada nessa hora */
type Drafts = Record<string, { draft: ScoreDraft; base: string }>;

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
  /** Muda sem redesenhar: a lista atrás da ficha só precisa saber quando ela fecha, e não a cada tecla */
  const [drafts] = useState(() => ({ current: readDrafts(key) }));

  return {
    /** Só vale por cima da mesma nota: se ela mudou, o digitado já subiu ou outro aparelho salvou por cima */
    get: (id: string, saved: ScoreDraft) => {
      const kept = drafts.current[id];
      return kept?.base === JSON.stringify(saved) ? kept.draft : null;
    },
    set: (id: string, saved: ScoreDraft, draft: ScoreDraft | null) => {
      const change = ({ [id]: _old, ...rest }: Drafts): Drafts => draft ? { ...rest, [id]: { draft, base: JSON.stringify(saved) } } : rest;
      writeDrafts(key, change(readDrafts(key)));
      drafts.current = change(drafts.current);
    },
  };
}
