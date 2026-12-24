import { getHeatNumbers, getRunnerId, getRunners, isDone, isFinal, readHeatPlan } from '../heats';
import { getHeatSettings, getPlacementRule } from '../scoring';
import { groupScores, type Ranked, type Ranker, type Unranked } from './ranker';
import { listProgress } from './situations';
import { t } from '@/i18n/t';

const LACKS_FINAL = t('Falta a final');
const tellFinal = (people: Unranked[]) => people.map(({ text, ...person }) => ({ ...person, text: text ? t`${text} na final` : LACKS_FINAL }));

/**
 * A bateria final, igual para todo jeito de ganhar: quem foi a ela vem primeiro, na ordem dela, e depois os
 * outros, na ordem das baterias. Montada e sem nenhum resultado, ela ainda não mexe na ordem.
 */
export const withFinal = (rank: Ranker): Ranker => input => {
  const { fields, entrants } = input;
  if (!getPlacementRule(fields)) return rank(input);

  const runners = getRunners(readHeatPlan(fields), [...groupScores(input).values()].flat(), entrants.map(({ id }) => id));
  const finalists = new Set(runners.filter(isFinal).map(({ id }) => id));
  // Quem faltou e ganhou outra bateria ainda vai correr: a falta não conta
  const scores = input.scores.filter(score => score.heat === null
    || runners.some(runner => runner.score && runner.id === getRunnerId(score) && isFinal(runner) === isFinal(score)));

  if (!runners.some(runner => isFinal(runner) && isDone(runner))) {
    const findings = rank({ ...input, scores });
    const lacksFinal = finalists.size > 0 || (getHeatSettings(fields).allowsFinal && getHeatNumbers(runners).length > 1);
    return lacksFinal ? { ...findings, progress: [...listProgress(findings, entrants.length), LACKS_FINAL] } : findings;
  }

  const rankPart = (inFinal: boolean) => rank({
    ...input,
    entrants: entrants.filter(({ id }) => finalists.has(id) === inFinal),
    scores: scores.filter(score => isFinal(score) === inFinal),
  });
  const [final, heats] = [rankPart(true), rankPart(false)];
  // Sem dizer que fez a final, pareceria errado: alguém que ficou atrás fez o mesmo, ou melhor
  const together = rank({ ...input, scores: scores.filter(score => isFinal(score) === finalists.has(getRunnerId(score))) }).ranked;
  const bestOther = Math.min(...together.filter(({ id }) => !finalists.has(id)).map(({ place }) => place));
  const describe = (person: Ranked): Ranked =>
    person.detail || together.find(({ id }) => id === person.id)!.place < bestOther ? person : { ...person, detail: t('Fez a final') };
  // Os finalistas que faltam, ou em dúvida, guardam os lugares deles
  const kept = final.ranked.length + final.missing.length + final.doubts.length;
  return {
    ranked: [...final.ranked.map(describe), ...heats.ranked.map(person => ({ ...person, place: person.place + kept }))],
    doubts: [...tellFinal(final.doubts), ...heats.doubts],
    missing: [...tellFinal(final.missing), ...heats.missing],
    out: [...tellFinal(final.out), ...heats.out],
    // Todos os finalistas faltaram ou foram desclassificados
    ...(kept === 0 && { notice: { title: t('Final sem resultado'), text: t('A organização decide quem sobe.') } }),
  };
};
