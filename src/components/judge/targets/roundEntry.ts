import type { ScoreChanges } from '@/lib/api/scores';
import { toSentence } from '@/lib/planText';
import { getDraftKey, getSeriesChanges, isShotsOver, type Shooter, toRoundValue } from '@/lib/targetLaunch';
import { describeTargetLane, getTotal, readSeries, sumShots } from '@/lib/targets';
import type { TargetLaunch } from './useTargetLaunch';
import { bit, t } from '@/i18n/t';

/** Onde a pessoa atira. Nulo: ela ainda não tem lugar. */
export type Spot = { turn: number; lane: number } | null;

/** "Turno 2, alvo 3, letra B" */
export const describeSpot = ({ rules, turnCount }: TargetLaunch, { turn, lane }: NonNullable<Spot>) =>
  toSentence(t`${turnCount > 1 ? bit`turno ${turn}, ` : bit``}${describeTargetLane(rules, lane)}`);

/** O que está na tela de uma série: o que já foi digitado ou o que está gravado */
export function readEntry({ rules, calculation: { parts }, device }: TargetLaunch, shooter: Shooter, round: number) {
  const saved = shooter.series[round - 1];
  const draft = device.drafts[getDraftKey(shooter.id, round)];
  if (!draft) return { saved, shots: saved?.shots ?? [], isDone: !!saved, sum: saved?.sum ?? 0, total: shooter.total, values: shooter.values };
  // Como a nota ficaria se a série acabasse aqui: no boliche, já com o bônus
  const changes = Object.entries(getSeriesChanges(rules, parts, shooter.values, round, toRoundValue(rules, draft)));
  const values = { ...shooter.values, ...Object.fromEntries(changes.flatMap(([key, value]) => value ? [[key, value]] : [])) };
  const total = getTotal(parts.map(({ chave_campo: key }) => readSeries(rules, values[key])), undefined);
  return { saved, shots: draft, isDone: false, sum: sumShots(draft), total, values };
}

const keepDraft = ({ updateDevice }: TargetLaunch, shooter: Shooter, round: number, shots: string[] | null) => updateDevice(device => {
  const { [getDraftKey(shooter.id, round)]: _old, ...drafts } = device.drafts;
  return { ...device, drafts: shots?.length ? { ...drafts, [getDraftKey(shooter.id, round)]: shots } : drafts };
});

/** A soma pela metade fica no aparelho: quem volta uma tela sem salvar não digita de novo */
export const keepSum = ({ updateDevice }: TargetLaunch, shooter: Shooter, round: number, digits: string) => updateDevice(device => {
  const { [getDraftKey(shooter.id, round)]: _old, ...sums } = device.sums;
  return { ...device, sums: digits ? { ...sums, [getDraftKey(shooter.id, round)]: digits } : sums };
});
export const readSum = ({ device }: TargetLaunch, shooter: Shooter, round: number) => device.sums[getDraftKey(shooter.id, round)] ?? '';

/** Cada flecha fica no aparelho, e a série completa vai para a nota. Devolve o que estava gravado, para desfazer. */
export function writeShots(launch: TargetLaunch, shooter: Shooter, spot: Spot, round: number, shots: string[]): { isOver: boolean; saved: ScoreChanges } {
  const { rules, calculation: { parts }, save, clearSituation } = launch;
  const isOver = isShotsOver(rules, shots, round);
  const changes = getSeriesChanges(rules, parts, shooter.values, round, isOver ? toRoundValue(rules, shots) : null);
  const saved = isOver || shooter.series[round - 1] ? save(shooter, spot, { ...clearSituation, ...changes }) : {};
  keepDraft(launch, shooter, round, isOver ? null : shots);
  return { isOver, saved };
}

/** Só a soma, sem as flechas */
export function writeSum(launch: TargetLaunch, shooter: Shooter, spot: Spot, round: number, sum: number): ScoreChanges {
  keepDraft(launch, shooter, round, null);
  keepSum(launch, shooter, round, '');
  return launch.save(shooter, spot, { ...launch.clearSituation, [launch.calculation.parts[round - 1].chave_campo]: { value: sum, text: String(sum) } });
}

/** Volta ao que era antes do último toque */
export function undoEntry(launch: TargetLaunch, shooter: Shooter, spot: Spot, round: number, { shots, saved }: { shots: string[]; saved: ScoreChanges }) {
  if (Object.keys(saved).length > 0) launch.save(shooter, spot, saved);
  keepDraft(launch, shooter, round, isShotsOver(launch.rules, shots, round) ? null : shots);
}
