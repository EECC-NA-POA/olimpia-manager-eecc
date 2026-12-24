import type { Entrant } from '@/hooks/useEntrants';
import { getGameVerb, toFinalScore } from '@/lib/gameText';
import { type DrawOption, type Game, getPlayerName, type PlayedGame } from '@/lib/games';
import { shortenName, shortenTeam, trimMiddle } from '@/lib/names';
import { countNoun, getGameNoun, toSentence } from '@/lib/planText';
import type { GameRules, Pair } from '@/lib/sports';
import { joinNames } from '@/lib/text';
import type { GamesPlan } from './useGamesPlan';
import { bit, t, tSaved } from '@/i18n/t';

/** Até aqui o nome da pessoa cabe inteiro nas duas linhas da placa. O da equipe pode encolher, mas o fim some no celular estreito. */
const PERSON_ROOM = 14;
const TEAM_ROOM = 22;
/** Com três quadras lado a lado no computador, a placa é mais estreita do que no celular */
const TEAM_FIT = 13;

/** O nome de cada um na placa, sem dois iguais: "João P. Santos", depois "João Pedro Santos" e, se ainda se repete, "312 João P. Santos" */
export function nameEntrants(rules: GameRules, entrants: Entrant[]) {
  const names = entrants.map(entrant => {
    const { name, number, branchName, members } = entrant;
    const short = !members ? shortenName(name, PERSON_ROOM).replace(/^(\S{9,}) \S\. (?=\S{9})/, '$1 ') // Nome e sobrenome compridos já enchem uma linha cada
      : rules.sport.family === 'court' ? shortenTeam(name, entrants, TEAM_FIT) : getPlayerName(rules, entrant);
    return [short, members ? trimMiddle(short) : name, `${number ?? branchName} ${short}`];
  });
  const isOnly = (name: string, rank: number) => names.filter(other => other[rank].slice(0, TEAM_ROOM) === name.slice(0, TEAM_ROOM)).length === 1;
  return new Map(entrants.map(({ id }, index) => [id, names[index].find(isOnly) ?? names[index][2]]));
}

/** "Jogo 3, quadra 1" */
export const describeGame = (rules: GameRules, { number, court }: Pick<Game, 'number' | 'court'>) =>
  `${toSentence(getGameNoun(rules).one)} ${number}, ${rules.sport.place.one} ${court}`;

/** "13 grupos e mata-mata" e a conta: "3 ou 4 em cada grupo. 67 jogos, até 18 por mesa. Cada um joga pelo menos 2." */
export function describeDraw(rules: GameRules, { groupCount, groupSizes, games, mostPerCourt, leastEach }: DrawOption, courts: number, isTeam: boolean) {
  const { family, place } = rules.sport;
  const total = t`${countNoun(games, getGameNoun(rules))}${courts > 1 ? bit`, até ${mostPerCourt} por ${place.one}` : bit``}.`;
  if (groupCount === 0) return { label: t('Só mata-mata'), hint: t`${total} Quem perde sai.` };
  const each = t`${isTeam && family === 'court' ? bit`Cada equipe` : bit`Cada um`} ${getGameVerb(rules).does}`;
  if (groupCount === 1) return { label: t('Todos contra todos'), hint: `${total} ${each}\u00a0${leastEach}.` };
  return {
    label: t`${groupCount} grupos e ${family === 'court' ? bit`finais` : bit`mata-mata`}`,
    hint: t`${groupSizes.length > 1 ? bit`${groupSizes[0]} ou ${groupSizes.at(-1)}` : groupSizes[0]} em cada grupo. ${total} ${each} pelo menos\u00a0${leastEach}.`,
  };
}

/** Sem quebrar a linha no meio do placar */
export const toText = (pair: Pair) => pair.join('\u00a0x\u00a0');

/** Por que o jogo não foi até o fim */
export const REASONS = { missed: 'W.O.', gaveUp: t('Desistência'), disqualified: t('Desclassificação') };

/** O que as placas não dizem: "25 x 18, 20 x 25", "Pênaltis: 4 x 3", "Ippon" ou por que não foi até o fim */
export function describeResult(rules: GameRules, result: PlayedGame) {
  const { sets, penalties, move, reason } = toFinalScore(rules, result);
  return [
    sets && !reason && sets.map(toText).join(', '),
    penalties && `${rules.sport.tieLabel}: ${toText(penalties)}`,
    reason ? REASONS[reason] : move && tSaved(move),
  ].filter(Boolean).join('. ');
}

/** Depois do jogo, uma troca ou a correção de outro mudou quem devia estar nele */
export const describeBypassed = ({ rules, getCall, isPair }: GamesPlan, ids: string[]) =>
  t`O lugar agora é de ${joinNames(ids.map(getCall))}, que não ${ids.length === 1 && !isPair(ids[0]) ? getGameVerb(rules).did : getGameVerb(rules).didMany}`;

/** "Outro juiz marcou 2 x 1: 11 x 5, 8 x 11, 11 x 9" ou "Outro juiz marcou Ippon a favor de Ana" */
export function describeConflict(rules: GameRules, game: PlayedGame, getCall: (id: string) => string) {
  const { ids, winner, score, move, reason } = toFinalScore(rules, game);
  const detail = describeResult(rules, game);
  const toWhom = winner === null ? t('dos dois') : t`a favor de ${getCall(ids[winner])}`;
  return t`Outro juiz marcou ${move || reason ? bit`${detail} ${toWhom}` : [toText(score), detail].filter(Boolean).join(': ')}`;
}
