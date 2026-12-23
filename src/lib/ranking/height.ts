import { countMisses, formatBar, getBestBar, getHeightMarks, hasHeightConflict, isOut, mergeHeights, rankHeights, toJump } from '../heights';
import { joinNames } from '../names';
import { getMainField } from '../scoringTemplates';
import { NO_MARK } from './parts';
import { describeDoubt, findNext, type Findings, groupScores, type Note, type Ranker, readNotes, type Values } from './ranker';

const hasMarks = (values: Values) => getHeightMarks(values).length > 0;

/** "1,30 m: XO e O". Quem parou de anotar antes não está em dúvida: o texto dele é o começo do outro. */
function listDoubts(notes: Note[], merged: Values): string[] {
  return getHeightMarks(merged).flatMap(({ bar }) => {
    const texts = [...new Set(notes.flatMap(({ values }) => getHeightMarks(values).filter(mark => mark.bar === bar).map(({ text }) => text)))];
    const longest = texts.reduce((best, text) => text.length > best.length ? text : best, '');
    return texts.every(text => longest.startsWith(text)) ? [] : [`${formatBar(bar)}: ${joinNames(texts)}`];
  });
}

/** Salto em altura: a barra mais alta, depois quem errou menos nela, depois quem errou menos até ela */
export const rankHeight: Ranker = input => {
  const key = getMainField(input.fields)!.chave_campo;
  const scores = groupScores(input);
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const entries: { id: string; values: Values; isConfirmed: boolean }[] = [];

  input.entrants.forEach(({ id }) => {
    const { results, situation, isConfirmed } = readNotes(scores.get(id)!, values => !!values[key] || hasMarks(values));
    if (situation) return findings.out.push({ id, text: situation, isConfirmed });
    if (results.length === 0) return findings.missing.push({ id });
    const detailed = results.filter(note => hasMarks(note.values));
    // Nota antiga pode ter só o resultado, sem os saltos
    const totals = [...new Set(results.filter(note => !hasMarks(note.values)).map(({ values }) => Math.round(values[key].value * 100)))];
    const values = detailed.length > 0 ? mergeHeights(detailed.map(note => note.values)) : toJump(totals[0], 'O') as Values;
    const best = getBestBar(values);
    const doubts = [
      ...(hasHeightConflict(detailed.map(note => note.values)) ? listDoubts(detailed, values) : []),
      ...(totals.some(total => total !== best) ? [describeDoubt([...new Set([...(best ? [best] : []), ...totals])].map(formatBar))] : []),
    ];
    const isChecked = detailed.length === 0 ? isConfirmed : getHeightMarks(values).every(({ bar, text }) =>
      detailed.some(note => note.isConfirmed && getHeightMarks(note.values).some(mark => mark.bar === bar && mark.text === text)));
    if (doubts.length > 0) findings.doubts.push({ id, text: doubts.join('\n') });
    else if (best) entries.push({ id, values, isConfirmed: isChecked });
    else if (isOut(values) || isChecked) findings.out.push({ id, text: NO_MARK, isConfirmed: isChecked });
    else findings.missing.push({ id, text: 'Ainda não passou nenhuma altura' });
  });

  const places = rankHeights(entries);
  const sorted = entries.map(entry => {
    const best = getBestBar(entry.values)!;
    return { ...entry, best, missesAt: countMisses(getHeightMarks(entry.values).filter(({ bar }) => bar === best)), place: places.get(entry.id)! };
  }).sort((a, b) => a.place - b.place);
  return {
    ...findings,
    ranked: sorted.map(({ id, place, best, missesAt, values, isConfirmed }) => {
      const next = findNext(sorted, place);
      return {
        id, place, isConfirmed, result: formatBar(best), isOpen: !isConfirmed && !isOut(values),
        ...(next?.best === best && { detail: missesAt < next.missesAt ? `Errou menos em ${formatBar(best)}` : 'Errou menos na prova toda' }),
      };
    }),
  };
};
