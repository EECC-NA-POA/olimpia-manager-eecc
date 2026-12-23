import type { Outcome } from './games/notes';
import { describeSlot, FIRST_EXTRA } from './games/plan';
import type { LiveGame, Touch } from './liveGame';
import { agree } from './names';
import { joinNames } from './text';
import { type GameRules, getPart, type Noun, type Pair, type Side } from './sports';

/** Do primeiro e do segundo do jogo */
export type Names = [string, string];

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** "Ana L." e "W.O." já trazem o ponto */
export const endSentence = (text: string) => text.endsWith('.') ? text : `${text}.`;

/** "jogo", "luta" no tatame ou "disputa" no cabo */
export const getGameNoun = ({ sport }: GameRules): Noun => sport.match ?? { one: 'jogo', many: 'jogos', isMasculine: true };
/** "joga", "luta" ou "disputa" */
export const getGameVerb = (rules: GameRules) => getGameNoun(rules).one.replace(/o$/, 'a');
/** "Jogo 3", ou "Jogo extra 1" quando não estava marcado */
export const getGameLabel = (rules: GameRules, number: number) =>
  `${capitalize(getGameNoun(rules).one)} ${number < FIRST_EXTRA ? number : `extra ${number - FIRST_EXTRA + 1}`}`;
export const getOtherLabel = (rules: GameRules) => `${getGameNoun(rules).isMasculine ? 'Outro' : 'Outra'} ${getGameNoun(rules).one}`;
/** "Quadra 1", "Campo 1", "Mesa 2" ou "Tatame 1" */
export const getPlaceLabel = ({ sport }: GameRules, court: number) => `${capitalize(sport.place.one)} ${court}`;

/** "1º do grupo A", "Vencedor do jogo 7" ou "Vencedor da luta 7" */
export function describeOpenSlot(rules: GameRules, slot: string) {
  const { one, isMasculine } = getGameNoun(rules);
  return describeSlot(slot).replace('do jogo', `${isMasculine ? 'do' : 'da'} ${one}`);
}

/** Na bocha a partida é sempre uma só */
const isOnlyPart = ({ sport, format }: GameRules) => !!format.ate && !sport.options.melhor_de;

/** "2º set", "1ª puxada" ou "3º quarto". Depois do último tempo é o desempate. */
export function getPartLabel(rules: GameRules, index: number) {
  if (rules.format.tempos && index >= rules.format.tempos) return rules.sport.tie === 'golden' ? 'desempate' : 'prorrogação';
  const { one, isMasculine } = getPart(rules);
  return isOnlyPart(rules) ? one : `${index + 1}${isMasculine ? 'º' : 'ª'} ${one}`;
}

/** O placar que se diz: na bocha é o da partida, "12 x 4", e não "1 x 0" */
export const toFinalScore = <T extends Pick<Outcome, 'score' | 'sets'>>(rules: GameRules, result: T): T =>
  isOnlyPart(rules) && result.sets ? { ...result, score: result.sets[0], sets: undefined } : result;

export const formatPair = ([a, b]: Pair, left: Side = 0) => left === 0 ? `${a} x ${b}` : `${b} x ${a}`;
/** Do lado de quem está à esquerda: "25 x 18, 20 x 25 e 15 x 12" */
export const describeSets = (sets: Pair[], left: Side = 0) => joinNames(sets.map(set => formatPair(set, left)));

/** Como está o jogo que ainda não acabou: "2º set: Norte 14, Centro 12" */
export function describeProgress(rules: GameRules, { index, points, wins }: LiveGame, names: Names) {
  // A puxada do cabo não tem pontos: conta quantas cada um ganhou
  const [a, b] = rules.sport.unit === rules.sport.part ? wins : points;
  const part = getPartLabel(rules, index);
  // O número não cai sozinho na linha de baixo
  return `${capitalize(part)}: ${names[0]}\u00A0${a}, ${names[1]}\u00A0${b}`;
}

const ENDINGS = { missed: 'por W.O.', gaveUp: 'por desistência', disqualified: 'por desclassificação' };

/** "Norte ganhou, 2 x 1", "Ana L. ganhou por ippon" ou "Empate, 2 x 2" */
export function describeResult(rules: GameRules, outcome: Outcome, names: Names): string {
  const { sport } = rules;
  const { winner, score, penalties, move, reason } = toFinalScore(rules, outcome);
  if (winner === null) return reason ? 'Ninguém veio' : `Empate, ${formatPair(score)}`;
  const won = agree(names[winner], 'ganhou', 'ganharam');
  if (move) return `${won} por ${move.toLowerCase().replace(/^por /, '')}`;
  if (reason && (reason === 'missed' || sport.moves)) return `${won} ${ENDINGS[reason]}`;
  return [
    `${won}, ${formatPair(score, winner)}`,
    penalties && ` e ${formatPair(penalties, winner)} nos ${sport.tieLabel!.toLowerCase()}`,
    reason && `, ${ENDINGS[reason]}`,
  ].filter(Boolean).join('');
}

/** "Norte fez quantos gols?" ou "Norte queimou quantos?" */
export const askHowMany = (name: string, many: string) => many === 'queimados' ? `${name} queimou quantos?` : `${agree(name, 'fez', 'fizeram')} quantos ${many}?`;

/** "ponto de Ana L.", "3 pontos de Norte" ou "Norte queimou 1" */
const describePoint = ({ one, many }: Noun, name: string, value = 1) =>
  one === 'queimado' ? `${name} queimou ${value}` : `${value > 1 ? `${value} ${many}` : one} de ${name}`;

/** O que o desfazer tira */
export function describeTouch(rules: GameRules, touch: Touch, names: Names, unit: Noun): string {
  const { unit: point, part, switchesAfter } = rules.sport;
  const ofPart = `${getPart(rules).isMasculine ? 'do' : 'da'} ${getPart(rules).one}`;
  switch (touch.type) {
    case 'point': return describePoint(unit, names[touch.side], touch.value);
    case 'serve': return 'quem saca primeiro';
    case 'close': return `fim ${ofPart}`;
    // Na mesa ninguém troca de cadeira
    case 'resume': return touch.hasSwitched ? 'virada de lado' : point === part && switchesAfter ? `começo ${ofPart}` : 'continuar sem virar';
    case 'swapSides': return 'troca de lados';
    case 'swapServer': return 'troca de quem saca';
    default: return 'resultado';
  }
}

/** Do relógio do aparelho: "14h32" */
export function formatTouchTime(time: string) {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? '' : `${date.getHours()}h${String(date.getMinutes()).padStart(2, '0')}`;
}
