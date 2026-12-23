import type { ScoreChanges } from '@/lib/api/scores';
import { toSentence } from '@/lib/planText';
import { getDraftKey, getSeriesChanges, isShotsOver, type Shooter, toRoundValue } from '@/lib/targetLaunch';
import { describeTargetLane, sumShots } from '@/lib/targets';
import type { TargetLaunch } from './useTargetLaunch';

/** Onde a pessoa atira. Nulo: ela ainda não tem lugar. */
export type Spot = { turn: number; lane: number } | null;

/** "Turno 2, alvo 3, letra B" */
export const describeSpot = ({ rules, turnCount }: TargetLaunch, { turn, lane }: NonNullable<Spot>) =>
  toSentence(`${turnCount > 1 ? `turno ${turn}, ` : ''}${describeTargetLane(rules, lane)}`);

/** O que está na tela de uma série: o que já foi digitado ou o que está gravado */
export function readEntry({ device }: TargetLaunch, shooter: Shooter, round: number) {
  const saved = shooter.series[round - 1];
  const draft = device.drafts[getDraftKey(shooter.id, round)];
  const typed = draft ? sumShots(draft) : 0;
  // Nota antiga só com o total: a primeira série começa a conta de novo
  const before = draft && !shooter.series.some(Boolean) ? 0 : shooter.total;
  return { saved, shots: draft ?? saved?.shots ?? [], isDone: !draft && !!saved, sum: draft ? typed : saved?.sum ?? 0, total: before + typed };
}

const keepDraft = ({ updateDevice }: TargetLaunch, shooter: Shooter, round: number, shots: string[] | null) => updateDevice(device => {
  const { [getDraftKey(shooter.id, round)]: _old, ...drafts } = device.drafts;
  return { ...device, drafts: shots?.length ? { ...drafts, [getDraftKey(shooter.id, round)]: shots } : drafts };
});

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
  return launch.save(shooter, spot, { ...launch.clearSituation, [launch.calculation.parts[round - 1].chave_campo]: { value: sum, text: String(sum) } });
}

/** Volta ao que era antes do último toque */
export function undoEntry(launch: TargetLaunch, shooter: Shooter, spot: Spot, round: number, { shots, saved }: { shots: string[]; saved: ScoreChanges }) {
  if (Object.keys(saved).length > 0) launch.save(shooter, spot, saved);
  keepDraft(launch, shooter, round, isShotsOver(launch.rules, shots, round) ? null : shots);
}
