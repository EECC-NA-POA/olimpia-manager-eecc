import { joinNames } from '../text';
import { countEntrants, countNoun } from '../planText';
import type { Findings } from './ranker';
import { bit, t, tAs } from '@/i18n/t';

export interface Situation {
  /** `late`: o que está na tela pode ser velho. `decide`: a conta acabou, e o resto é com a organização */
  kind: 'late' | 'doubt' | 'missing' | 'unconfirmed' | 'decide' | 'ready' | 'nobody';
  title: string;
  text?: string;
}

const countLeft = (count: number) => t`${count === 1 ? bit`Falta` : bit`Faltam`} ${count}`;

/** O que falta quando o que se conta são pessoas ou equipes */
export const listProgress = ({ missing, ranked }: Pick<Findings, 'missing' | 'ranked'>, total: number): string[] => {
  const open = ranked.filter(({ isOpen }) => isOpen).length;
  return [
    ...(missing.length > 0 ? [t`${countLeft(missing.length)} de ${total}`] : []),
    ...(open > 0 ? [t`${open} ainda no meio da prova`] : []),
  ];
};

/** As colocações do pódio com mais de um */
const listTies = ({ ranked, hasNoTies }: Findings) =>
  hasNoTies ? [] : [1, 2, 3].filter(place => ranked.filter(other => other.place === place).length > 1);

/** Do mais grave para o mais leve. O primeiro diz se já dá para premiar. */
export function listSituations(findings: Findings, total: number, isTeam: boolean): Situation[] {
  const { ranked, doubts, out, progress = listProgress(findings, total), unconfirmed, notice } = findings;
  const unchecked = [...ranked, ...out].filter(({ isConfirmed, isOpen }: { isConfirmed?: boolean; isOpen?: boolean }) => !isConfirmed && !isOpen).length;
  const waiting = unconfirmed ?? (unchecked > 0 ? countNoun(unchecked, { one: t('resultado'), many: t('resultados') }) : undefined);
  // Enquanto falta alguma coisa, o empate ainda pode se desfazer
  const ties = doubts.length + progress.length === 0 ? listTies(findings) : [];
  const found: Situation[] = [
    ...(doubts.length > 0 ? [{ kind: 'doubt' as const, title: t('Conferir com os juízes'), text: t`${countEntrants(doubts.length, isTeam)} com resultados que não batem` }] : []),
    ...(progress.length > 0 ? [{ kind: 'missing' as const, title: t('Ainda não acabou'), text: progress.join('. ') }] : []),
    ...(waiting ? [{ kind: 'unconfirmed' as const, title: t('Falta conferir'), text: t`${waiting} sem a conferência do juiz` }] : []),
    ...(notice ? [{ kind: 'decide' as const, ...notice }] : []),
    ...(ties.length > 0 ? [{ kind: 'decide' as const, title: t`Empate no ${joinNames(ties.map(place => tAs('antes de lugar')`${place}º`))} lugar`, text: t('A organização decide.') }] : []),
  ];
  if (found.length > 0) return found;
  return [ranked.length > 0 ? { kind: 'ready', title: t('Pronta para a premiação') } : { kind: 'nobody', title: t('Acabou sem ninguém no pódio') }];
}

/** Com leitura velha ninguém sabe se a conta acabou: um juiz pode ter corrigido um resultado. O que já faltava continua faltando. */
export const listLateSituations = (situations: Situation[], late: string): Situation[] =>
  ['ready', 'decide', 'nobody'].includes(situations[0].kind)
    ? [{ kind: 'late', title: t('Confira antes de premiar'), text: t`${late}. Um juiz pode ter corrigido algum resultado.` }, ...situations.filter(({ kind }) => kind === 'decide')]
    : situations;
