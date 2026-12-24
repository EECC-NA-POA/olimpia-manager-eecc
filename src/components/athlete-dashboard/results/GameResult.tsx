import { CourtGround, CourtPlayers, getTableClass } from '@/components/venue/CourtBoard';
import type { Tint } from '@/components/venue/Piece';
import { FlipWord, ScoreFlips } from '@/components/venue/ScoreFlips';
import { describeSets } from '@/lib/gameText';
import { isWomenOnly } from '@/lib/gender';
import { describeOwnGame, getOwnKey, type OwnGame, readOwnGames } from '@/lib/ownGames';
import { type GameRules, readGameRules } from '@/lib/sports';
import '@/styles/boards/game-result.css';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';
import { t, tSaved } from '@/i18n/t';

const OWN: Tint = ['#EE7E01', '#994F00'];
const RIVAL: Tint = ['#35597A', '#1F3A54'];

/** O placar em cima da quadra: quem está olhando fica à esquerda, de laranja */
function Scoreboard({ rules, game: { winner, score, move, reason }, isWoman, rivalIsWoman, isTeam }: { rules: GameRules; game: OwnGame; isWoman?: boolean; rivalIsWoman?: boolean; isTeam: boolean }) {
  const { venue, sport } = rules;
  /** Na falta, só aparece quem veio */
  const came = [0, 1].map(side => reason !== 'missed' || winner === side);
  const text = (move && tSaved(move)) ?? (reason === 'missed' ? 'W.O.' : sport.moves ? winner === 0 ? t('Vitória') : t('Derrota') : null);
  return (
    <div className={`own-game ${sport.moves ? 'is-fight' : getTableClass(venue)}`} aria-hidden>
      <CourtGround venue={venue} isWhole />
      {came[0] && <span className="own-game-side"><CourtPlayers venue={venue} isWhole people={isTeam ? Infinity : 1} isWoman={isWoman} color={OWN} /></span>}
      {came[1] && <span className="own-game-side is-right"><CourtPlayers venue={venue} isWhole isRight people={isTeam ? Infinity : 1} isWoman={rivalIsWoman} color={RIVAL} /></span>}
      {text ? <FlipWord side={reason === 'missed' && winner !== null ? winner === 0 ? 1 : 0 : undefined}>{text}</FlipWord> : <ScoreFlips score={score} />}
    </div>
  );
}

/** Um cartão por jogo, o mais novo em cima. Nunca a tabela, os pontos do grupo ou a posição. */
export function GameResult({ modality, fields, scores, isWoman, isFinished }: ResultArtProps) {
  const rules = readGameRules(fields)!;
  const category = isWomenOnly(modality.categoria);
  return (
    <ol className="space-y-5">
      {readOwnGames(fields, scores).map(game => {
        const isTeam = game.team !== undefined;
        const rival = game.rival || t('adversário');
        return (
          <li key={getOwnKey(game)} className="space-y-2">
            <Scoreboard rules={rules} game={game} isTeam={isTeam} isWoman={isTeam ? category : isWoman} rivalIsWoman={category} />
            <div>
              <p className="font-display text-2xl font-bold leading-7 text-olimpics-green-deep">{describeOwnGame(rules, game)}</p>
              <p className="break-words [text-wrap:balance]">{game.team ? t`${game.team} contra ${rival}` : t`Contra ${rival}`}</p>
              {game.sets && game.reason !== 'missed' && <p className="font-semibold">{describeSets(game.sets)}</p>}
            </div>
            <ResultStatus isConfirmed={game.isConfirmed} isFinished={isFinished} />
          </li>
        );
      })}
    </ol>
  );
}
