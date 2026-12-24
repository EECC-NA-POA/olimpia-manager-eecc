import type { Score, ScoreChanges, ScoreTarget } from '@/lib/api/scores';
import { isSameValue, type NewMark } from '@/lib/scoreQueue';
import { type FieldValue, FINAL_HEAT, FINAL_PREFIX, getCalculation, SITUATION_KEY } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';

export interface SheetTarget {
  modalityId: number;
  modelId: number;
  target: ScoreTarget;
  heatKey: string;
}

/**
 * O que a ficha manda para a fila: só os campos em que o juiz mexeu, um pedido por pessoa.
 * `shown` são as notas deste juiz de quando ele começou a digitar: o que mudar depois disso ele não viu.
 */
export function toSheetMarks({ modalityId, modelId, target: { athleteIds, teamId, heat }, heatKey }: SheetTarget, fields: CampoModelo[], shown: Score[], wanted: ScoreChanges, notes: string): NewMark[] {
  const calculation = getCalculation(fields);
  const prefix = heat === FINAL_HEAT ? FINAL_PREFIX : '';
  return athleteIds.flatMap((athleteId): NewMark[] => {
    const own = shown.find(score => score.athleteId === athleteId);
    const read = (key: string): FieldValue | null => own?.values[key] ?? null;
    // O resultado que o sistema calcula sai das partes, na hora de gravar
    const touched = Object.keys(wanted).filter(key => key !== calculation?.result.chave_campo && !isSameValue(wanted[key], read(key)));
    // "Não compareceu" vale para a nota inteira: um tempo que chegou depois, que a ficha não mostrou, também tem de ser perguntado
    const isWhole = touched.includes(SITUATION_KEY) && !!wanted[SITUATION_KEY];
    const hasNotes = notes !== (own?.notes ?? '');
    if (touched.length === 0 && !hasNotes) return [];
    // Dar um tempo é também dizer que ele teve resultado
    const keys = [...new Set([...(isWhole ? Object.keys(wanted).filter(key => key !== calculation?.result.chave_campo) : touched), SITUATION_KEY])];
    return [{
      modalityId, modelId, athleteId, teamId, isExact: true,
      fields: calculation ? [calculation.result, ...calculation.parts] : [],
      changes: {
        ...(heat !== null && !prefix && { [heatKey]: { value: heat, text: String(heat) } }),
        ...Object.fromEntries(keys.map(key => [prefix + key, wanted[key] ?? null])),
      },
      seen: { ...(heat !== null && !prefix && { [heatKey]: [read(heatKey)] }), ...Object.fromEntries(keys.map(key => [prefix + key, [read(key)]])) },
      ...(hasNotes && { notes, seenNotes: [own?.notes ?? ''] }),
    }];
  });
}
