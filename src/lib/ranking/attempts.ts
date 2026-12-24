import { formatMeters, listMarks, rankAttempts } from '../attempts';
import { getCalculation, getScoringFields } from '../scoring';
import { listParts } from './parts';
import { rankPlain } from './plain';
import { findNext, type Ranker } from './ranker';
import { t } from '@/i18n/t';

/** No degrau estreito do pódio, o "m" não vai sozinho para a linha de baixo */
const write = (mark: number) => formatMeters(mark).replace(' ', '\u00a0');

/** Saltos e lançamentos: a melhor marca, depois a segunda, e assim por diante */
export const rankMarks: Ranker = input => {
  const calculation = getCalculation(getScoringFields(input.fields));
  if (!calculation) return rankPlain(input);
  const { findings, entries } = listParts(input, calculation);
  const places = rankAttempts(entries, calculation);
  const sorted = entries.map(entry => {
    const marks = listMarks(entry.values, calculation.parts);
    return { ...entry, place: places.get(entry.id)!, marks: marks.length > 0 ? marks : [entry.total.value] };
  }).sort((a, b) => a.place - b.place);
  return {
    ...findings,
    ranked: sorted.map(({ id, place, result, isConfirmed, isOpen, marks }) => {
      const next = findNext(sorted, place)?.marks ?? [];
      const index = marks.findIndex((mark, position) => mark !== next[position]);
      const other = next[index] === undefined ? t('nenhuma') : write(next[index]);
      return { id, place, result, isConfirmed, isOpen, ...(index > 0 && { detail: t`Desempate pela ${index + 1}ª marca: ${write(marks[index])} contra ${other}` }) };
    }),
  };
};
