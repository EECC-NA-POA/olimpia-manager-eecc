import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import type { Reason, TournamentGame } from '@/lib/games';
import type { Side } from '@/lib/sports';
import { describeGame } from './NextGame';
import { Screen, Second } from './parts';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';

interface PickMoveProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  ids: Ids;
  winner: Side;
}

/** Luta: o golpe que ganhou, ou por que ela parou */
export function PickMove({ desk, launch, game, ids, winner }: PickMoveProps) {
  const { rules } = desk;
  const names = desk.getNames(ids);
  const title = describeGame(desk, game);
  const finish = (ending: { move: string } | { reason: Reason }) => {
    desk.begin(game, ids, [{ type: 'finish', winner, ...ending }]);
    launch.change({ game: game.number });
  };
  return (
    <Screen id={`golpe:${game.number}:${winner}`} title={title} question={`Como ${names[winner]} ganhou?`} onBack={launch.back} onClose={launch.close}>
      <CourtBoard
        venue={rules.venue} label={title} className="game-board"
        sides={desk.getPieces(ids).map((piece, side) => side === winner ? { ...piece, tone: 'selected' as const } : piece) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 grid-cols-2 gap-2 pt-1">
        {rules.sport.moves!.map(({ label }) => <Second key={label} className="h-16 border-primary bg-primary/10 text-lg" onClick={() => finish({ move: label })}>{label}</Second>)}
        <Second className="h-16" onClick={() => finish({ reason: 'gaveUp' })}>Desistência</Second>
        <Second className="h-16" onClick={() => finish({ reason: 'disqualified' })}>Desclassificação</Second>
      </div>
    </Screen>
  );
}
