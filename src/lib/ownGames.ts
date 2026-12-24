import type { AthleteScore } from './api/scores';
import { readGameKeys } from './gameKeys';
import { getGameLabel, nameMove, toFinalScore } from './gameText';
import { byWeight, type PlayedGame, readGames } from './games/notes';
import { FIRST_EXTRA } from './games/plan';
import { type GameRules, readGameRules } from './sports';
import type { CampoModelo } from '@/types/dynamicScoring';
import { bit, t } from '@/i18n/t';

/** Um jogo do lado de quem está olhando: vencedor 0 é a própria pessoa ou a equipe dela */
export interface OwnGame extends PlayedGame {
  /** Só em equipe ou dupla */
  team?: string;
  rival: string;
}

/** Fora da montagem, dois celulares podem ter dado o mesmo número a adversários diferentes */
export const getOwnKey = ({ number, rival }: OwnGame) => number < FIRST_EXTRA ? String(number) : `${number}:${rival}`;

/** Os jogos de uma pessoa, do mais novo para o mais antigo. Se dois juízes lançaram o mesmo, só a versão que vale. */
export function readOwnGames(fields: CampoModelo[], scores: Pick<AthleteScore, 'athleteId' | 'judgeId' | 'values'>[]): OwnGame[] {
  const rules = readGameRules(fields);
  if (!rules) return [];
  const versions = scores.flatMap(score => {
    const names = readGameKeys(score.values);
    return readGames(rules, [score], []).map((game): OwnGame => {
      const { equipe, adversario } = names.get(game.number)!;
      return { ...toFinalScore(rules, game), team: equipe?.text, rival: adversario?.text ?? '' };
    });
  }).sort(byWeight);
  return [...new Map([...versions].reverse().map(game => [getOwnKey(game), game])).values()].sort((a, b) => b.number - a.number);
}

/** "Jogo 3: vitória, 2 x 1", "Luta 2: derrota por ippon" ou "Jogo 1: vitória por W.O." */
export function describeOwnGame(rules: GameRules, { number, winner, score, penalties, move, reason }: OwnGame): string {
  const result = winner === 0 ? t('vitória') : winner === null && !reason ? t('empate') : t('derrota');
  const how = move ? t` por ${nameMove(move)}`
    : reason === 'missed' ? winner === 0 ? t(' por W.O.') : t(', não compareceu')
    : reason && rules.sport.moves ? winner === 0 ? '' : reason === 'gaveUp' ? t(', desistiu') : t(', desclassificação')
    : t`, ${score.join(' x ')}${penalties ? bit` e ${penalties.join(' x ')} nos ${rules.sport.tieLabel!.toLowerCase()}` : bit``}`;
  const ending = winner === 0 && reason === 'gaveUp' ? t(', o adversário desistiu') : winner === 0 && reason === 'disqualified' ? t(', o adversário foi desclassificado')
    : rules.sport.moves ? '' : reason === 'gaveUp' ? t(', desistiu') : reason === 'disqualified' ? t(', desclassificação') : '';
  return `${getGameLabel(rules, number)}: ${result}${how}${ending}`;
}
