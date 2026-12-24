import { getModalityVenue } from '../scoringTemplates';
import { isWorkVenue } from '../venues/criteria';
import { describeSituation, describeVotes, getPanelScore, getVotes } from '../votes';
import { describeDoubt, type Findings, groupScores, placeBy, type Ranker } from './ranker';
import { t } from '@/i18n/t';

/** A maior média dos jurados, e só para quem já tem a nota de todos */
export const rankPanel: Ranker = input => {
  const isWork = isWorkVenue(getModalityVenue(input.modality, input.fields));
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const entries: { id: string; value: number; result: string; isConfirmed: boolean }[] = [];
  groupScores(input).forEach((scores, id) => {
    const panel = getPanelScore(scores, input.fields);
    const { average, situation, isConfirmed, votes } = panel;
    const text = describeVotes(panel);
    // A correção de um jurado pode ter chegado só a parte da equipe
    const versions = scores.flatMap(score => getVotes([score], input.fields));
    const uneven = votes.map(({ judgeId, sheet }) => [...new Set(versions.flatMap(other => other.judgeId === judgeId && other.sheet === sheet ? other.total.text : []))])
      .find(totals => totals.length > 1);
    if (situation) findings.out.push({ id, text: describeSituation(situation, isWork), isConfirmed });
    else if (uneven) findings.doubts.push({ id, text: describeDoubt(uneven, t('Do mesmo jurado')) });
    else if (average) entries.push({ id, value: average.value, result: average.text, isConfirmed });
    else if (panel.panel !== null && votes.length > panel.panel) findings.doubts.push({ id, text: text! });
    else findings.missing.push({ id, ...(text && { text }) });
  });
  return { ...findings, ranked: placeBy(entries, (a, b) => b.value - a.value).map(({ value, ...entry }) => entry) };
};
