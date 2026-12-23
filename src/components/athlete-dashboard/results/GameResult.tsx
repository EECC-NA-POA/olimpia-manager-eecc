import { CourtGround, CourtPlayers } from '@/components/venue/CourtBoard';
import type { Tint } from '@/components/venue/Piece';
import { describeSets } from '@/lib/gameText';
import { isWoman as isWomanCategory } from '@/lib/gender';
import { describeOwnGame, type OwnGame, readOwnGames } from '@/lib/ownGames';
import { type GameRules, readGameRules } from '@/lib/sports';
import '@/styles/boards/game-result.css';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';

const OWN: Tint = ['#EE7E01', '#994F00'];
const RIVAL: Tint = ['#35597A', '#1F3A54'];

/** O placar em cima da quadra: quem está olhando fica à esquerda, de laranja */
function Scoreboard({ rules, game: { winner, score, move, reason }, isWoman, rivalIsWoman, isTeam }: { rules: GameRules; game: OwnGame; isWoman?: boolean; rivalIsWoman?: boolean; isTeam: boolean }) {
  const { venue, sport } = rules;
  const isPair = isTeam && sport.family !== 'court';
  const text = move ?? (reason === 'missed' ? 'W.O.' : sport.moves ? winner === 0 ? 'Vitória' : 'Derrota' : null);
  return (
    <div className="own-game" aria-hidden>
      <CourtGround venue={venue} />
      <span className="own-game-side"><CourtPlayers venue={venue} isPair={isPair} isWoman={isWoman} color={OWN} /></span>
      <span className="own-game-side is-right"><CourtPlayers venue={venue} isRight isPair={isPair} isWoman={rivalIsWoman} color={RIVAL} /></span>
      <span className="board-flip own-game-score">
        {text ? <span className="own-game-word">{text}</span> : score.map((value, side) => (
          <span key={side} className="contents">
            {side === 1 && <span className="own-game-x">x</span>}
            {String(value).split('').map((digit, index) => <span key={index} className="board-digit">{digit}</span>)}
          </span>
        ))}
      </span>
    </div>
  );
}

/** Um cartão por jogo, o mais novo em cima. Nunca a tabela, os pontos do grupo ou a posição. */
export function GameResult({ modality, fields, scores, isWoman, isFinished }: ResultArtProps) {
  const rules = readGameRules(fields)!;
  const category = isWomanCategory(modality.categoria) ?? (/^masc/i.test(modality.categoria ?? '') ? false : undefined);
  return (
    <ol className="space-y-5">
      {readOwnGames(fields, scores).map(game => {
        const isTeam = game.team !== undefined;
        const rival = game.rival || 'adversário';
        return (
          <li key={game.number} className="space-y-2">
            <Scoreboard rules={rules} game={game} isTeam={isTeam} isWoman={isTeam ? category : isWoman} rivalIsWoman={category} />
            <div>
              <p className="font-display text-2xl font-bold leading-7 text-olimpics-green-deep">{describeOwnGame(rules, game)}</p>
              <p className="break-words">{game.team ? `${game.team} contra ${rival}` : `Contra ${rival}`}</p>
              {game.sets && <p className="font-semibold">{describeSets(game.sets)}</p>}
            </div>
            <ResultStatus isConfirmed={game.isConfirmed} isFinished={isFinished} />
          </li>
        );
      })}
    </ol>
  );
}
