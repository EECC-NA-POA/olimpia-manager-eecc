import { useState } from 'react';
import { useBackButton } from '@/hooks/useBackButton';
import { getNextOnCourt, isReady, type Tournament } from '@/lib/games';
import { CourtPicker, NoGames } from './CourtPicker';
import { Finished } from './Finished';
import { ALL_COURTS, type GameRef, readCourt, writeCourt } from './gameDraft';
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
  /** A quadra do juiz fica guardada no aparelho */
  const [own, setOwn] = useState(() => readCourt(judgeId, modality.id));
  /** A da folha se pergunta toda vez: pode ser a de outro juiz */
  const [sheet, setSheet] = useState<number | null>(null);
  /** O último que este juiz fechou, para rever */
  const [last, setLast] = useState<GameRef | null>(null);
  const shared = { desk, launch };
  const isPaper = mode === 'papel';
  const court = courts === 1 ? 1 : isPaper ? sheet : own !== null && own <= courts ? own : null;
  const setCourt = isPaper ? setSheet : setOwn;
  /** De volta a "Qual é a sua quadra?" */
  const onBack = courts > 1 ? () => setCourt(null) : undefined;
  useBackButton(onBack && court !== null && number === null && !view ? 1 : 0, () => setCourt(null));

  const onConfirmed = (done: GameRef, after: Tournament) => {
    setLast(done);
    // Digitando, abre o seguinte da mesma quadra. Corrigir, jogo fora da ordem e quem marca todas voltam para a tela de onde vieram.
    const isInOrder = isPaper && depth === 1 && (courts === 1 || sheet !== null || own !== ALL_COURTS);
    const next = isInOrder && !rules.sport.moves ? getNextOnCourt(after, desk.findGame(done.number).court) : undefined;
    // O que ficou pela metade não abre por cima: a tela do próximo jogo pergunta
    if (!next || !isReady(next) || desk.getDraft(next)) return launch.finish();
    const ids = next.sides.map(({ id }) => id) as Ids;
    desk.begin(next, ids, []);
    launch.finish({ game: { number: next.number, ids } });
  };

  if (number !== null) {
    const game = desk.findGame(number, launch.ids);
    if (view?.name === 'fix' || desk.findDraft(game)) return <OpenGame key={number} {...shared} game={game} onConfirmed={onConfirmed} />;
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

  if (courts === 0) return <PickPair {...shared} last={last} />;
  if (court === null || court === ALL_COURTS) {
    const pick = (picked: number) => { if (!isPaper) writeCourt(judgeId, modality.id, picked); setCourt(picked); };
    return court === null
      ? <CourtPicker {...shared} last={last} kind={isPaper ? 'sheet' : 'own'} onPick={pick} />
      : <CourtPicker {...shared} last={last} kind="all" onPick={pick} onBack={onBack} />;
  }
  const next = getNextOnCourt(tournament, court);
  return next
    ? <NextGame key={next.number} {...shared} game={next} last={last} onBack={onBack} />
    : <NoGames {...shared} court={court} last={last} onBack={onBack} />;
}
