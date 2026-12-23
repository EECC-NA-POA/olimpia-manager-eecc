import { useState } from 'react';
import type { FieldValue } from '@/lib/scoring';

export type SheetDraft = Record<string, FieldValue>;
/** Folha e pessoa → as notas tocadas que ainda não foram enviadas */
type Drafts = Record<string, SheetDraft>;

const read = (key: string): Drafts => {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; }
};
const write = (key: string, drafts: Drafts) => {
  try {
    if (Object.keys(drafts).length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(drafts));
  } catch { /* Só se perde se a página recarregar no meio de uma pessoa */ }
};
export const getDraftId = (sheet: number, personId: string) => `${sheet}:${personId}`;

/** As notas começadas ficam no aparelho até o jurado enviar: nem recarregar nem fechar a tela perde */
export function useCriteriaDrafts(judgeId: string, modalityId: number) {
  const key = `notas-pela-metade:${judgeId}:${modalityId}`;
  const [drafts, setDrafts] = useState(() => read(key));
  return {
    drafts,
    /** A que o jurado mexeu por último fica no fim */
    started: Object.keys(drafts).map(id => ({ sheet: Number(id[0]), personId: id.slice(2) })),
    saveDraft: (id: string, marks: SheetDraft | null) => {
      const { [id]: _old, ...others } = drafts;
      const next = marks ? { ...others, [id]: marks } : others;
      write(key, next);
      setDrafts(next);
    },
  };
}

export type CriteriaDrafts = ReturnType<typeof useCriteriaDrafts>;
