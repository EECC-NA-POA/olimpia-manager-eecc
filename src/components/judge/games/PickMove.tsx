import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import type { Reason, TournamentGame } from '@/lib/games';
import type { Side } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { describeGame } from './NextGame';
import { Screen, Second } from './parts';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';
import { bit, t, tSaved } from '@/i18n/t';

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
  const moves = rules.sport.moves!;
  const names = desk.getNames(ids);
  const title = describeGame(desk, game);
  const finish = (ending: { move: string } | { reason: Reason }) => {
    desk.begin(game, ids, [{ type: 'finish', winner, ...ending }]);
    launch.change({ game: { number: game.number, ids } });
  };
  return (
    <Screen id={`golpe:${game.number}:${winner}`} title={title} question={t`Como ${names[winner]} ${desk.getPairs(ids)[winner] ? bit`ganharam` : bit`ganhou`}?`} onBack={launch.back}>
      <CourtBoard
        venue={rules.venue} label={title} className="game-board"
        sides={desk.getPieces(ids).map((piece, side) => side === winner ? { ...piece, tone: 'selected' as const } : piece) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 grid-cols-2 gap-2 pt-1">
        {/* Com três, o que vale mais fica com a linha inteira */}
        {moves.map(({ label }, index) => <Second key={label} className={cn('min-h-[64px] border-primary bg-primary/10 text-lg', index === 0 && moves.length % 2 === 1 && 'col-span-2')} onClick={() => finish({ move: label })}>{tSaved(label)}</Second>)}
        {/* Com a letra do aparelho maior, uma embaixo da outra */}
        <div className="col-span-2 grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
          <Second className="min-h-[64px]" onClick={() => finish({ reason: 'gaveUp' })}>{t('Desistência')}</Second>
          <Second className="min-h-[64px]" onClick={() => finish({ reason: 'disqualified' })}>{t('Desclassificação')}</Second>
        </div>
      </div>
    </Screen>
  );
}
