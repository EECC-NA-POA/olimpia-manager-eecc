import type { Outcome } from './games/notes';
import { describeSlot, FIRST_EXTRA } from './games/plan';
import type { LiveGame, Touch } from './liveGame';
import { getGameNoun, ofNoun, toSentence } from './planText';
import { joinNames } from './text';
import { BURNED, type GameRules, getPart, type Noun, type Pair, type Side } from './sports';
import { bit, t, tAs, tSaved } from '@/i18n/t';
import { showHour } from '@/i18n/format';
import { getLanguage } from '@/i18n/language';

/** Do primeiro e do segundo do jogo */
export type Names = [string, string];

/** "Ana L." e "W.O." já trazem o ponto */
export const endSentence = (text: string) => text.endsWith('.') ? text : `${text}.`;

/** O que se faz no jogo. Cada forma inteira, porque em outro idioma o verbo não se monta com pedaços. */
const PLAY = { does: t('joga'), did: t('jogou'), didMany: t('jogaram'), doing: t('jogando'), toDo: t('jogar') };
const FIGHT = { does: tAs('verbo')`luta`, did: t('lutou'), didMany: t('lutaram'), doing: t('lutando'), toDo: t('lutar') };
const DISPUTE = { does: tAs('verbo')`disputa`, did: t('disputou'), didMany: t('disputaram'), doing: t('disputando'), toDo: t('disputar') };
const PULL = { does: t('puxa'), did: t('puxou'), didMany: t('puxaram'), doing: t('puxando'), toDo: t('puxar') };
export const getGameVerb = ({ venue, sport }: GameRules) =>
  venue === 'tug' ? PULL : venue === 'arm' ? DISPUTE : sport.match ? FIGHT : PLAY;
/** "ippon", "pontos": o golpe que ganhou, para dizer depois de "ganhou por" */
export const nameMove = (move: string) => tSaved(move).toLowerCase().replace(/^(por|by) /, '');
/** "Jogo 3", ou "Jogo extra 1" quando não estava marcado */
export const getGameLabel = (rules: GameRules, number: number) =>
  t`${toSentence(getGameNoun(rules).one)} ${number < FIRST_EXTRA ? number : bit`extra ${number - FIRST_EXTRA + 1}`}`;
export const getOtherLabel = (rules: GameRules) => t`${getGameNoun(rules).isMasculine ? bit`Outro` : bit`Outra`} ${getGameNoun(rules).one}`;
/** "Quadra 1", "Campo 1", "Mesa 2" ou "Tatame 1" */
export const getPlaceLabel = ({ sport }: GameRules, court: number) => `${toSentence(sport.place.one)} ${court}`;

/** "1º do grupo A", "Vencedor do jogo 7" ou "Vencedor da luta 7" */
export const describeOpenSlot = (rules: GameRules, slot: string) => describeSlot(slot, ofNoun(getGameNoun(rules)));

/** Na bocha a partida é sempre uma só */
const isOnlyPart = ({ sport, format }: GameRules) => !!format.ate && !sport.options.melhor_de;

/** "2º set", "1ª puxada" ou "3º quarto". Depois do último tempo é o desempate. */
export function getPartLabel(rules: GameRules, index: number) {
  if (rules.format.tempos && index >= rules.format.tempos) return rules.sport.tie === 'golden' ? t('desempate') : t('prorrogação');
  const { one, isMasculine } = getPart(rules);
  return isOnlyPart(rules) ? one : t`${index + 1}${isMasculine ? bit`º` : bit`ª`} ${one}`;
}

/** Com o artigo: "o 2º set", "a 1ª puxada" ou "a prorrogação". Para voltar: "ao 2º set". */
export function namePart(rules: GameRules, index: number, isReturn?: boolean) {
  const label = getPartLabel(rules, index);
  const isExtra = !!rules.format.tempos && index >= rules.format.tempos;
  const isMasculine = isExtra ? rules.sport.tie === 'golden' : getPart(rules).isMasculine;
  if (isReturn) return t`voltar ${isMasculine ? bit`ao` : bit`à`} ${label}`;
  return isMasculine ? tAs('parte do jogo')`o ${label}` : tAs('parte do jogo')`a ${label}`;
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
  return `${toSentence(part)}: ${names[0]}\u00A0${a}, ${names[1]}\u00A0${b}`;
}

const ENDINGS = { missed: t('por W.O.'), gaveUp: t('por desistência'), disqualified: t('por desclassificação') };

/** "Norte ganhou, 2 x 1", "Ana L. ganhou por ippon", "Empate, 2 x 2" ou, na dupla, "Ana L. e Bia R. ganharam, 2 x 1". Curto: dos pênaltis basta quem ganhou, e da desistência, o placar. */
export function describeResult(rules: GameRules, outcome: Outcome, names: Names, isPair = false, isShort = false): string {
  const { sport } = rules;
  const { winner, score, penalties, move, reason } = toFinalScore(rules, outcome);
  if (winner === null) return reason ? t('Ninguém veio') : t`Empate, ${formatPair(score)}`;
  const won = t`${names[winner]} ${isPair ? bit`ganharam` : bit`ganhou`}`;
  if (isShort && penalties && sport.tieLabel === t('Pênaltis')) return t`${won} nos pênaltis`;
  if (move) return t`${won} por ${nameMove(move)}`;
  if (reason && (reason === 'missed' || sport.moves)) return `${won} ${ENDINGS[reason]}`;
  return [
    `${won}, ${formatPair(score, winner)}`,
    penalties && t` e ${formatPair(penalties, winner)} nos ${sport.tieLabel!.toLowerCase()}`,
    reason && !isShort && `, ${ENDINGS[reason]}`,
  ].filter(Boolean).join('');
}

/** "Norte fez quantos gols?", "Norte queimou quantos?" ou "Ana L. e Bia R. fizeram quantos pontos?" */
export const askHowMany = (name: string, many: string, isPair = false) =>
  many === BURNED.many ? t`${name} queimou quantos?` : t`${name} ${isPair ? bit`fizeram` : bit`fez`} quantos ${many}?`;

/** "ponto de Ana L.", "3 pontos de Norte" ou "Norte queimou 1" */
const describePoint = ({ one, many }: Noun, name: string, value = 1) =>
  one === BURNED.one ? t`${name} queimou ${value}` : tAs('de quem é o ponto')`${value > 1 ? `${value} ${many}` : one} de ${name}`;

/** O que o desfazer tira */
export function describeTouch(rules: GameRules, touch: Touch, names: Names, unit: Noun): string {
  const { one: part, isMasculine } = getPart(rules);
  switch (touch.type) {
    case 'point': return describePoint(unit, names[touch.side], touch.value);
    case 'serve': return t('quem saca primeiro');
    case 'close': return t`fim ${isMasculine ? bit`do` : bit`da`} ${part}`;
    case 'resume': return touch.hasSwitched ? t('troca de lados') : t`volta ${getGameNoun(rules).isMasculine ? bit`ao` : bit`à`} ${getGameNoun(rules).one}`;
    case 'swapSides': return t('troca de lados');
    case 'swapServer': return t('troca de quem saca');
    default: return t('resultado');
  }
}

/** Do relógio do aparelho: "14h32", que só o português escreve assim */
export function formatTouchTime(time: string) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  return getLanguage() !== 'pt-BR' ? showHour(date) : `${date.getHours()}h${String(date.getMinutes()).padStart(2, '0')}`;
}
