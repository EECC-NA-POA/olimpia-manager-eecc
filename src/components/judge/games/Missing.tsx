import { useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { FlipWord } from '@/components/venue/ScoreFlips';
import { useBackButton } from '@/hooks/useBackButton';
import { type GameNote, getPendingGames, isReady, type Tournament, type TournamentGame } from '@/lib/games';
import { getLiveGame } from '@/lib/liveGame';
import { getGameNoun } from '@/lib/planText';
import type { Side } from '@/lib/sports';
import { markMissing, markWinner } from './Finished';
import { type GameRef, writeDraft } from './gameDraft';
import { describeGame } from './NextGame';
import { Footer, Main, Screen, Second, Third } from './parts';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';

interface MissingProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  ids: Ids;
  onConfirmed: (done: GameRef, after: Tournament) => void;
}

/** Quem não veio perde por W.O. Sobe já conferido: não há placar para mostrar aos dois. */
export function Missing({ desk, launch, game, ids, onConfirmed }: MissingProps) {
  const [missing, setMissing] = useState<Side | null>(null);
  useBackButton(missing === null ? 0 : 1, () => setMissing(null));
  const { rules, tournament } = desk;
  const { number } = game;
  const names = desk.getNames(ids);
  const pairs = desk.getPairs(ids);
  const title = describeGame(desk, game);
  const noun = getGameNoun(rules);

  const toNote = (note: Pick<GameNote, 'number' | 'ids'>, winner: Side | null): GameNote =>
    ({ ...note, outcome: getLiveGame(rules, [{ type: 'finish', winner, reason: 'missed' }], false).outcome, isConfirmed: true });
  const save = (notes: GameNote[]) => {
    const after = desk.save(...notes);
    notes.forEach(note => writeDraft(desk.judgeId, desk.modality.id, note, null));
    onConfirmed({ number, ids }, after);
  };

  if (missing === null) {
    return (
      <Screen id={`falta:${number}`} title={title} question={desk.isTeam ? 'Quem faltou?' : 'Quem não veio?'} onBack={launch.back}>
        <p className="text-base">Toque em quem não veio.</p>
        <CourtBoard
          venue={rules.venue} label={title} className="game-board"
          sides={desk.getPieces(ids).map((piece, side) => piece && { ...piece, onPick: () => setMissing(side as Side) }) as [CourtSide, CourtSide]}
        />
      </Screen>
    );
  }

  const present: Side = missing === 0 ? 1 : 0;
  const absent = ids[missing];
  // Os outros que já têm adversário. O que ainda não tem se resolve quando a vaga abrir.
  const later = getPendingGames(tournament, absent).filter(other => isReady(other) && other.number !== number);
  const laterNotes = later.map(other => toNote({ number: other.number, ids: other.sides.map(({ id }) => id) as Ids }, other.sides[0].id === absent ? 1 : 0));
  return (
    <Screen id={`falta:${number}:${missing}`} title={title} question={`${names[missing]} não ${pairs[missing] ? 'vieram' : 'veio'}`} onBack={() => setMissing(null)}>
      <p className="text-base">{names[present]} {pairs[present] ? 'ganham' : 'ganha'} por W.O.</p>
      <CourtBoard
        venue={rules.venue} label={title} className="game-board"
        sides={desk.getPieces(ids).map((piece, side) => side === missing ? markMissing(piece) : markWinner(piece)) as [CourtSide, CourtSide]}
      >
        <FlipWord side={missing}>W.O.</FlipWord>
      </CourtBoard>
      <Footer>
        <Main onClick={() => save([toNote({ number, ids }, present)])}>{later.length > 0 ? `${pairs[missing] ? 'Perdem' : 'Perde'} só ${noun.isMasculine ? 'este' : 'esta'} ${noun.one}` : 'Confirmar o W.O.'}</Main>
        {later.length > 0 && (
          <Second className="min-h-[64px] text-lg leading-6" onClick={() => save([toNote({ number, ids }, present), ...laterNotes])}>
            {pairs[missing] ? 'Não vêm mais: perdem' : 'Não vem mais: perde'} {noun.isMasculine ? 'os' : 'as'} {later.length + 1} {noun.many} que faltam
          </Second>
        )}
        <Third onClick={() => save([toNote({ number, ids }, null)])}>{names[present]} também não {pairs[present] ? 'vieram' : 'veio'}</Third>
      </Footer>
    </Screen>
  );
}
