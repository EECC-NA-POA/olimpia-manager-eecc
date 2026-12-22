import type { Score } from '@/lib/api/scores';

/** A nota mais nova de cada juiz, separando a de quem está usando a tela */
export function latestByJudge(scores: Score[], judgeId: string) {
  const all = [...new Map(scores.map(score => [score.judgeId, score])).values()];
  return {
    all,
    mine: all.find(score => score.judgeId === judgeId),
    others: all.filter(score => score.judgeId !== judgeId),
  };
}
