import { describeResult, endSentence, getGameLabel } from '@/lib/gameText';
import type { TournamentGame } from '@/lib/games';
import { useSendStatus } from '../LastSaved';
import { type GameRef, getDraftMode } from './gameDraft';
import { Strip } from './parts';
import type { GameLaunch } from './useGameLaunch';
import type { Desk } from './useGames';

interface NoticeProps {
  desk: Desk;
  launch: GameLaunch;
  /** O jogo que já está na tela */
  current?: TournamentGame;
  /** O último que este juiz fechou */
  last: GameRef | null;
  /** Sem ela, a tela já diz o que fazer */
  hint?: string;
}

/** Uma coisa por vez: o jogo pela metade, o que falta conferir, o último resultado ou a dica */
export function Notice({ desk, launch, current, last, hint }: NoticeProps) {
  const status = useSendStatus();
  const { rules } = desk;
  const [open] = desk.listOpen().filter(({ game, draft }) => game.number !== current?.number || !current.sides.every(({ id }) => !id || draft.ids.includes(id)));
  if (open) {
    const { game: { number }, draft } = open;
    // Se a vaga deste jogo passou para outros, o número não diz qual é
    const label = number === current?.number ? desk.getNames(draft.ids).join(' contra ') : getGameLabel(rules, number);
    return <Strip isWarning action="Continuar" onAction={() => launch.open({ mode: getDraftMode(draft), game: { number, ids: draft.ids } })}>{label} ficou pela metade.</Strip>;
  }
  const [unchecked] = desk.listUnchecked().filter(({ number }) => number !== current?.number);
  if (unchecked) {
    return <Strip isWarning action="Conferir" onAction={() => launch.open({ view: { name: 'game', number: unchecked.number, ids: unchecked.result!.ids } })}>Falta conferir: {getGameLabel(rules, unchecked.number).toLowerCase()}.</Strip>;
  }
  const game = last && last.number !== current?.number ? desk.findGame(last.number, last.ids) : null;
  if (game?.result) {
    // Só cabem duas linhas: dos pênaltis basta quem ganhou, e da desistência, o placar
    const text = describeResult(rules, game.result, desk.getNames(game.result.ids)).replace(/,.*(?= nos pênaltis)|, por .*/, '');
    return (
      <Strip action="Rever" onAction={() => launch.open({ view: { name: 'game', number: game.number, ids: game.result!.ids } })}>
        {/* Se foi enviado vem antes, e o placar não quebra no meio */}
        <strong className="whitespace-nowrap">{endSentence(status)}</strong> {endSentence(text).replace(/ x /g, '\u00A0x\u00A0')}
      </Strip>
    );
  }
  return hint ? <Strip>{hint}</Strip> : null;
}
