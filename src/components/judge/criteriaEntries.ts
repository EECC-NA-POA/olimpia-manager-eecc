import type { Entrant } from '@/hooks/useEntrants';
import { applyQueued, type Score } from '@/lib/api/scores';
import { getRaceScores, readHeatPlan } from '@/lib/heats';
import type { QueuedScore } from '@/lib/scoreQueue';
import { calculateResult, formatSaved, SITUATION_KEY } from '@/lib/scoring';
import { getCriteria, getMarks, getPanelScore, OWN_SHEET, sortByOrder } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { t } from '@/i18n/t';

/** Uma pessoa, equipe ou trabalho, como este jurado vê */
export interface CriteriaEntry {
  entrant: Entrant;
  /** Na ordem de apresentação, ou o número do trabalho */
  number: number | null;
  /** Como chamar na tela: sem o nome, quando o jurado não pode saber de quem é */
  name: string;
  athleteIds: string[];
  /** As notas deste jurado: uma, ou a de cada pessoa da equipe, com a mais completa no fim */
  scores: Score[];
  /** A mais completa delas */
  values: Score['values'];
  /** Faltou ou foi desclassificada: ninguém precisa dar nota */
  situation: string | null;
}

interface EntriesOptions {
  entrants: Entrant[];
  scores: Score[];
  modelFields: CampoModelo[];
  judgeId: string;
  /** O que ainda não subiu já aparece */
  queued: QueuedScore[];
  hidesNames: boolean;
}

export function getCriteriaEntries({ entrants, scores, modelFields, judgeId, queued, hidesNames }: EntriesOptions): CriteriaEntry[] {
  const numbers = new Map(readHeatPlan(modelFields)?.places.map(({ id, lane }) => [id, lane]));
  const getPlace = (id: string) => numbers.get(id) ?? null;
  const current = applyQueued(scores, judgeId, queued);
  return sortByOrder(entrants, getPlace).map(entrant => {
    const all = getRaceScores(current, [entrant]);
    const mine = all.filter(score => score.judgeId === judgeId).sort((a, b) => Object.keys(a.values).length - Object.keys(b.values).length);
    const number = getPlace(entrant.id);
    return {
      entrant,
      number,
      name: hidesNames ? t`Trabalho ${number}` : entrant.name,
      athleteIds: entrant.members?.map(({ athleteId }) => athleteId) ?? [entrant.id],
      scores: mine,
      values: mine.at(-1)?.values ?? {},
      situation: getPanelScore(all, modelFields).situation,
    };
  });
}

/** A nota que já está em uma folha. Nula enquanto falta um critério. */
export function getSheetTotal(values: Score['values'], sheet: number, modelFields: CampoModelo[]) {
  const calculation = getCriteria(modelFields)!;
  const saved = sheet === OWN_SHEET && values[calculation.result.chave_campo];
  if (saved) return { ...saved, text: formatSaved(calculation.result, saved.text) };
  return calculateResult(calculation, getMarks(values, sheet, calculation.parts));
}

/** Nesta folha não falta nada. Quem entrou na equipe depois da nota ainda está sem: ela volta para a fila, já preenchida. */
export const isSheetDone = ({ situation, athleteIds, scores }: CriteriaEntry, sheet: number, modelFields: CampoModelo[]) =>
  !!situation || athleteIds.every(athleteId => scores.some(({ athleteId: owner, values }) =>
    owner === athleteId && ((sheet === OWN_SHEET && !!values[SITUATION_KEY]) || !!getSheetTotal(values, sheet, modelFields))));

/** "8 Bia Prates", ou só o número do trabalho sem nome */
export const describeEntry = ({ number, name, entrant }: CriteriaEntry) => number === null ? name : name === entrant.name ? `${number} ${name}` : String(number);

/** Quem aparece na luz: a pessoa ou, na equipe, uma mulher e um homem da mesma cor */
export const toCast = ({ entrant: { branchName, members, isWoman } }: CriteriaEntry, getColor: (team: string) => number) => {
  const color = getColor(branchName);
  return members ? [{ color, isWoman: true }, { color }] : [{ color, isWoman }];
};
