import { describeSlot, type DrawOption, type Game, type PlayedGame } from '@/lib/games';
import { joinNames } from '@/lib/names';
import { countNoun, getGameNoun, ofNoun, toSentence } from '@/lib/planText';
import type { GameRules, Pair } from '@/lib/sports';

/** "joga", "luta" ou "disputa" */
export function getVerb(rules: GameRules) {
  const { one, isMasculine } = getGameNoun(rules);
  return isMasculine ? 'joga' : one;
}
/** "jogou", "lutou" ou "disputou" */
export const getPastVerb = (rules: GameRules) => getVerb(rules).replace(/a$/, 'ou');

/** "1º do grupo A", "Vencedor do jogo 7" ou "Vencedor da luta 7" */
export const describeOpenSlot = (rules: GameRules, slot: string) => describeSlot(slot).replace('do jogo', ofNoun(getGameNoun(rules)));

/** "Jogo 3, quadra 1" */
export const describeGame = (rules: GameRules, { number, court }: Pick<Game, 'number' | 'court'>) =>
  `${toSentence(getGameNoun(rules).one)} ${number}, ${rules.sport.place.one} ${court}`;

/** "13 grupos e mata-mata" e a conta: "3 ou 4 em cada grupo. 67 jogos, até 18 por mesa. Cada um joga pelo menos 2." */
export function describeDraw(rules: GameRules, { groupCount, groupSizes, games, mostPerCourt, leastEach }: DrawOption, courts: number) {
  const { family, place } = rules.sport;
  const total = `${countNoun(games, getGameNoun(rules))}${courts > 1 ? `, até ${mostPerCourt} por ${place.one}` : ''}.`;
  if (groupCount === 0) return { label: 'Só mata-mata', hint: `${total} Quem perde sai.` };
  const each = `${family === 'court' ? 'Cada equipe' : 'Cada um'} ${getVerb(rules)}`;
  if (groupCount === 1) return { label: 'Todos contra todos', hint: `${total} ${each}\u00a0${leastEach}.` };
  return {
    label: `${groupCount} grupos e ${family === 'court' ? 'finais' : 'mata-mata'}`,
    hint: `${groupSizes.join(' ou ')} em cada grupo. ${total} ${each} pelo menos\u00a0${leastEach}.`,
  };
}

/** Sem quebrar a linha no meio do placar */
export const toText = (pair: Pair) => pair.join('\u00a0x\u00a0');

/** Por que o jogo não foi até o fim */
export const REASONS = { missed: 'W.O.', gaveUp: 'Desistência', disqualified: 'Desclassificação' };

/** O que as placas não dizem: "25 x 18, 20 x 25", "Pênaltis: 4 x 3", "Ippon" ou por que não foi até o fim */
export const describeResult = ({ sport }: GameRules, { sets, penalties, move, reason }: PlayedGame) => [
  sets && !reason && sets.map(toText).join(', '),
  penalties && `${sport.tieLabel}: ${toText(penalties)}`,
  reason ? REASONS[reason] : move,
].filter(Boolean).join('. ');

/** Depois do jogo, uma troca ou a correção de outro mudou quem devia estar nele */
export const describeBypassed = (rules: GameRules, names: string[]) =>
  `O lugar agora é de ${joinNames(names)}, que não ${names.length === 1 ? getPastVerb(rules) : `${getVerb(rules)}ram`}`;

/** "Outro juiz marcou 2 x 1: 11 x 5, 8 x 11, 11 x 9" ou "Outro juiz marcou Ippon a favor de Ana" */
export function describeConflict(rules: GameRules, game: PlayedGame, getCall: (id: string) => string) {
  const { ids, winner, score, move, reason } = game;
  const detail = describeResult(rules, game);
  const toWhom = winner === null ? 'dos dois' : `a favor de ${getCall(ids[winner])}`;
  return `Outro juiz marcou ${move || reason ? `${detail} ${toWhom}` : [toText(score), detail].filter(Boolean).join(': ')}`;
}
