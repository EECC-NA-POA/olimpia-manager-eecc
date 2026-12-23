import { chooseScore, getHeatNumbers, getRunners, isDone, isFinal, readHeatPlan } from '../heats';
import { formatSaved, getHeatSettings, getTimeField, parseTime, POSITION_KEY } from '../scoring';
import { rankPlain } from './plain';
import { describeDoubt, findNext, type Findings, groupScores, listValues, placeBy, type Ranked, type Ranker, readNotes, type Values } from './ranker';
import { listProgress } from './situations';

interface Run {
  id: string;
  inFinal: boolean;
  time: number;
  /** A largada, e o juiz que viu a chegada: só entre eles a ordem se compara */
  start: string;
  position: number;
  result: string;
  isConfirmed: boolean;
}

/** Mesmo tempo é empate, a não ser que todos os empatados tenham chegado juntos na mesma largada, em ordem */
const separate = (runs: Run[]) => runs.map(run => {
  const tied = runs.filter(({ time }) => time === run.time);
  const isSeen = tied.length > 1 && tied.every(({ start, position }) => start === run.start && position > 0);
  return { ...run, arrival: isSeen ? run.position : 0 };
});
const compare = (a: Run & { arrival: number }, b: Run & { arrival: number }) => a.time - b.time || a.arrival - b.arrival;

/** Ganha o menor tempo. Quem correu a final vem primeiro, e depois os outros, pelo tempo da bateria. */
export const rankRace: Ranker = input => {
  const { fields, entrants } = input;
  const field = getTimeField(fields);
  if (!field) return rankPlain(input);

  const hasTime = (values: Values) => !!values[field.chave_campo];
  const scores = groupScores(input);
  const runners = getRunners(readHeatPlan(fields), [...scores.values()].flat(), entrants.map(({ id }) => id));
  const finals = new Map(runners.filter(isFinal).map(runner => [runner.id, runner]));
  const heats = new Map(runners.filter(runner => !isFinal(runner)).map(runner => [runner.id, runner]));
  /** Montada e sem nenhum resultado, a final ainda não mexe na ordem */
  const hasFinal = [...finals.values()].some(isDone);

  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const runs: Run[] = [];
  entrants.forEach(({ id }) => {
    const inFinal = hasFinal && finals.has(id);
    const own = scores.get(id)!.filter(score => isFinal(score) === inFinal);
    const { results, situation, isConfirmed } = readNotes(own, hasTime);
    // Quem faltou e ganhou outra bateria ainda vai correr
    const isWaiting = !(inFinal ? finals : heats).get(id)?.score || (!situation && results.length === 0);
    if (isWaiting) return findings.missing.push({ id, ...(inFinal && { text: 'Falta a final' }) });
    if (situation) return findings.out.push({ id, text: inFinal ? `${situation} na final` : situation, isConfirmed });
    const times = listValues(results, field);
    if (times.length > 1) return findings.doubts.push({ id, text: `${describeDoubt(times)}${inFinal ? ' na final' : ''}` });
    const { heat, judgeId, values } = chooseScore(own.filter(score => hasTime(score.values)));
    const saved = values[field.chave_campo];
    runs.push({
      id, inFinal, isConfirmed,
      time: parseTime(saved.text) ?? saved.value,
      start: `${heat}:${judgeId}`,
      position: values[POSITION_KEY]?.value ?? 0,
      result: formatSaved(field, saved.text),
    });
  });

  const finalists = placeBy(separate(runs.filter(({ inFinal }) => inFinal)), compare);
  // Os finalistas que faltam, ou em dúvida, guardam os lugares deles
  const kept = [...findings.missing, ...findings.doubts].filter(({ id }) => hasFinal && finals.has(id)).length;
  const others = placeBy(separate(runs.filter(({ inFinal }) => !inFinal)), compare, finalists.length + kept + 1);
  const describe = (sorted: typeof finalists): Ranked[] => sorted.map(run => {
    const next = findNext(sorted, run.place);
    const detail = run.arrival && next?.time === run.time ? 'Chegou na frente'
      // Sem isto, pareceria errado: alguém que ficou atrás fez o mesmo tempo, ou menos
      : run.inFinal && others.length > 0 && run.time >= others[0].time ? 'Fez a final' : undefined;
    return { id: run.id, place: run.place, result: run.result, detail, isConfirmed: run.isConfirmed };
  });
  findings.ranked = [...describe(finalists), ...describe(others)];

  const lacksFinal = !hasFinal && (finals.size > 0 || (getHeatSettings(fields).allowsFinal && getHeatNumbers(runners).length > 1));
  return lacksFinal ? { ...findings, progress: [...listProgress(findings, entrants.length), 'Falta a final'] } : findings;
};
