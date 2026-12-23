import { useState } from 'react';
import { getNextOnCourt, isReady, type Tournament } from '@/lib/games';
import { CourtPicker, NoGames } from './CourtPicker';
import { Finished } from './Finished';
import { readCourt, writeCourt } from './gameDraft';
import { Missing } from './Missing';
import { NextGame } from './NextGame';
import { OpenGame } from './OpenGame';
import { PickMove } from './PickMove';
import { PickPair, PickSide } from './PickPlayer';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';

/** Uma tela só para todos os esportes: o jogo aberto, o que está por cima dele ou, embaixo de tudo, o próximo */
export function GameLauncher({ desk, launch }: { desk: Desk; launch: GameLaunch }) {
  const { judgeId, modality, tournament, courts, rules } = desk;
  const { game: number, view, mode, depth } = launch;
  const [chosen, setChosen] = useState(() => readCourt(judgeId, modality.id));
  /** O último que este juiz fechou, para rever */
  const [last, setLast] = useState<number | null>(null);
  const court = courts === 1 ? 1 : chosen && chosen <= courts ? chosen : null;
  const shared = { desk, launch };

  const onConfirmed = (done: number, after: Tournament) => {
    setLast(done);
    // Uma folha atrás da outra. Corrigir e jogo fora da ordem voltam para o próximo jogo.
    const next = mode === 'papel' && courts === 1 && depth === 1 && !rules.sport.moves ? getNextOnCourt(after, 1) : undefined;
    if (!next || !isReady(next)) return launch.finish();
    desk.begin(next, next.sides.map(({ id }) => id) as Ids, []);
    launch.finish({ game: next.number });
  };

  if (number !== null) {
    const game = desk.findGame(number);
    if (mode === 'papel' || desk.findDraft(game)) return <OpenGame key={number} {...shared} game={game} onConfirmed={onConfirmed} />;
    // Aberto pelo endereço, sem nada marcado neste aparelho
    return game.result ? <Finished {...shared} game={game} onBack={launch.back} onConfirmed={onConfirmed} /> : <NextGame {...shared} game={game} last={last} onBack={launch.back} />;
  }
  if (view?.name === 'other') return <PickPair {...shared} />;
  if (view && 'number' in view) {
    const game = desk.findGame(view.number, view.ids);
    const ids = game.sides.map(({ id }) => id) as Ids;
    switch (view.name) {
      case 'move': return <PickMove {...shared} game={game} ids={view.ids} winner={view.winner} />;
      case 'missing': return <Missing {...shared} game={game} ids={ids} onConfirmed={onConfirmed} />;
      case 'slot': return <PickSide {...shared} game={game} ids={view.ids} side={view.side} />;
      case 'again': return <NextGame key={view.number} {...shared} game={{ ...game, result: undefined }} last={last} onBack={launch.back} />;
      case 'game': return game.result
        ? <Finished key={view.number} {...shared} game={game} onBack={launch.back} onConfirmed={onConfirmed} />
        : <NextGame key={view.number} {...shared} game={game} last={last} onBack={launch.back} />;
    }
  }

  if (courts === 0) return <PickPair {...shared} />;
  if (courts > 1 && (court === null || mode === 'papel')) {
    return <CourtPicker {...shared} last={last} onPick={picked => { writeCourt(judgeId, modality.id, picked); setChosen(picked); }} />;
  }
  const next = getNextOnCourt(tournament, court!);
  const onBack = courts > 1 ? () => setChosen(null) : undefined;
  return next
    ? <NextGame key={next.number} {...shared} game={next} last={last} onBack={onBack} />
    : <NoGames {...shared} court={court!} last={last} onBack={onBack} />;
}
