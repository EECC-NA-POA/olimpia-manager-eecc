import { formatSaved, getTimeField, parseTime, POSITION_KEY } from '../scoring';
import { rankPlain } from './plain';
import { findNext, listResults, placeBy, type Ranker } from './ranker';
import { t } from '@/i18n/t';

/** Ganha o menor tempo. O mesmo tempo é empate, a não ser que todos os empatados tenham chegado juntos na mesma largada, em ordem. */
export const rankRace: Ranker = input => {
  const field = getTimeField(input.fields);
  if (!field) return rankPlain(input);
  const { findings, entries } = listResults(input, field);
  const runs = entries.map(({ id, isConfirmed, saved, score: { heat, judgeId, values } }) => ({
    id, isConfirmed,
    time: parseTime(saved.text) ?? saved.value,
    // A largada, e o juiz que viu a chegada: só entre eles a ordem se compara
    start: `${heat}:${judgeId}`,
    position: values[POSITION_KEY]?.value ?? 0,
    result: formatSaved(field, saved.text),
  }));
  const sorted = placeBy(runs.map(run => {
    const tied = runs.filter(({ time }) => time === run.time);
    const isSeen = tied.length > 1 && tied.every(({ start, position }) => start === run.start && position > 0);
    return { ...run, arrival: isSeen ? run.position : 0 };
  }), (a, b) => a.time - b.time || a.arrival - b.arrival);
  return {
    ...findings,
    ranked: sorted.map(({ id, place, result, isConfirmed, time, arrival }) => (
      { id, place, result, isConfirmed, ...(arrival && findNext(sorted, place)?.time === time && { detail: t('Chegou na frente') }) }
    )),
  };
};
