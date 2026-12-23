import { describeSlot, type DrawOption, type Game, type PlayedGame } from '@/lib/games';
import { countNoun, toSentence } from '@/lib/planText';
import { type GameRules, getPart, type Noun, type Pair } from '@/lib/sports';

const GAME: Noun = { one: 'jogo', many: 'jogos', isMasculine: true };
/** No tatame não há jogo: há luta */
export const getGameNoun = (rules: GameRules) => rules.sport.family === 'fight' ? getPart(rules) : GAME;

/** "1º do grupo A", "Vencedor do jogo 7" ou "Vencedor da luta 7" */
export const describeOpenSlot = (rules: GameRules, slot: string) =>
  rules.sport.family === 'fight' ? describeSlot(slot).replace('do jogo', 'da luta') : describeSlot(slot);

/** "Jogo 3, quadra 1" */
export const describeGame = (rules: GameRules, { number, court }: Pick<Game, 'number' | 'court'>) =>
  `${toSentence(getGameNoun(rules).one)} ${number}, ${rules.sport.place.one} ${court}`;

/** "13 grupos e mata-mata" e a conta: "3 ou 4 em cada grupo. 67 jogos, até 18 por mesa. Cada um joga pelo menos 2." */
export function describeDraw(rules: GameRules, { groupCount, groupSizes, games, mostPerCourt, leastEach }: DrawOption, courts: number) {
  const { family, place } = rules.sport;
  const total = `${countNoun(games, getGameNoun(rules))}${courts > 1 ? `, até ${mostPerCourt} por ${place.one}` : ''}.`;
  if (groupCount === 0) return { label: 'Só mata-mata', hint: `${total} Quem perde sai.` };
  const each = `${family === 'court' ? 'Cada equipe' : 'Cada um'} ${family === 'fight' ? 'luta' : 'joga'}`;
  if (groupCount === 1) return { label: 'Todos contra todos', hint: `${total} ${each} ${leastEach}.` };
  return {
    label: `${groupCount} grupos e ${family === 'court' ? 'finais' : 'mata-mata'}`,
    hint: `${groupSizes.join(' ou ')} em cada grupo. ${total} ${each} pelo menos ${leastEach}.`,
  };
}

const toText = (pair: Pair) => pair.join(' x ');

/** O que as placas não dizem: "25 x 18, 20 x 25", "Pênaltis: 4 x 3", "Ippon" ou por que não foi até o fim */
export function describeResult({ sport }: GameRules, { sets, penalties, move, reason }: PlayedGame) {
  const why = { missed: 'W.O.', gaveUp: 'Desistência', disqualified: 'Desclassificação' };
  return [
    sets && !reason && sets.map(toText).join(', '),
    penalties && `${sport.tieLabel}: ${toText(penalties)}`,
    reason ? why[reason] : move,
  ].filter(Boolean).join('. ');
}
