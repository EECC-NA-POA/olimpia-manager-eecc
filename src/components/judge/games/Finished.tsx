import { useState } from 'react';
import { Check } from 'lucide-react';
import { CourtBoard, type CourtSide, isLongName } from '@/components/venue/CourtBoard';
import { FlipWord, ScoreFlips } from '@/components/venue/ScoreFlips';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { describeResult, describeSets, endSentence, formatTouchTime, getGameLabel } from '@/lib/gameText';
import type { PlayedGame, Tournament, TournamentGame } from '@/lib/games';
import type { Side } from '@/lib/sports';
import { useSendStatus } from '../LastSaved';
import { QueueNotice } from '../QueueNotice';
import { type GameRef, writeDraft } from './gameDraft';
import { describeGame } from './NextGame';
import { Footer, Main, Screen, Second, Third } from './parts';
import type { GameLaunch } from './useGameLaunch';
import { type Desk, getVersions } from './useGames';

/** Quem faltou sai do desenho, e quem ganhou fica em destaque. O nome comprido enche a placa sozinho: o "W.O." já diz que não veio. */
export const markMissing = (piece: CourtSide | null) => piece && { ...piece, tone: 'muted' as const, detail: isLongName(piece.name) ? undefined : 'Não veio' };
export const markWinner = (piece: CourtSide | null) => piece && { ...piece, result: '✓' };

interface FinishedProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  /** O que este juiz marcou neste aparelho: vê a versão dele, mesmo que valha a de outro juiz */
  own?: PlayedGame;
  left?: Side;
  /** Ao vivo: tira o toque que acabou o jogo */
  undo?: { label: string; onClick: () => void };
  onBack?: () => void;
  onConfirmed: (done: GameRef, after: Tournament) => void;
}

/** O resultado, para mostrar aos dois e conferir */
export function Finished({ desk, launch, game, own, left = 0, undo, onBack, onConfirmed }: FinishedProps) {
  const [isErasing, setIsErasing] = useState(false);
  const status = useSendStatus();
  const { rules, judgeId, modality } = desk;
  const { number } = game;
  const { shown: saved, others } = getVersions(game, judgeId, !!own);
  // Apagado em outro celular, o resultado continua neste até o juiz dizer o que fazer
  const shown = saved ?? own;
  if (!shown) return null;

  const { ids, winner, score, sets, isConfirmed, time, reason } = shown;
  const names = desk.getNames(ids);
  const pieces = desk.getPieces(ids);
  const order: Side[] = left === 0 ? [0, 1] : [1, 0];
  const save = (outcome: PlayedGame | null) => {
    const after = desk.save({ number, ids, outcome, isConfirmed: outcome !== null });
    writeDraft(judgeId, modality.id, { number, ids }, null);
    onConfirmed({ number, ids }, after);
  };
  const fix = () => {
    if (!rules.sport.moves && !reason) return launch.open({ mode: 'papel', game: { number, ids }, view: { name: 'fix', shown } });
    // Luta, falta e desistência se lançam do começo: sem os toques de antes, não voltam como jogo pela metade
    writeDraft(judgeId, modality.id, { number, ids }, null);
    launch.open({ view: { name: 'again', number, ids } });
  };

  const question = describeResult(rules, shown, names);
  /** Só diz que os outros veem depois que chegou lá */
  const isSent = status === 'Enviado';
  const hint = isConfirmed
    ? `Conferido às ${formatTouchTime(time)}. ${isSent ? 'Já é o resultado oficial.' : 'Fica oficial quando for enviado.'}`
    : saved ? `Mostre para os dois. Os atletas ${isSent ? 'já veem' : 'veem quando for enviado'}, com o aviso de que falta conferir.`
    : 'Só está guardado neste celular. Os atletas veem depois que você tocar em Está certo.';
  const isMissed = reason === 'missed';
  return (
    <Screen id={`acabou:${number}:${isConfirmed}`} title={describeGame(desk, game)} question={question} onBack={onBack}>
      <CourtBoard
        venue={rules.venue} label={question} className="game-board"
        sides={order.map(side => side === winner ? markWinner(pieces[side]) : isMissed ? markMissing(pieces[side]) : pieces[side]) as [CourtSide, CourtSide]}
      >
        {isMissed ? <FlipWord side={winner === null ? undefined : winner === order[0] ? 1 : 0}>W.O.</FlipWord> : !rules.sport.moves && <ScoreFlips score={score} left={left} />}
      </CourtBoard>
      <div className="min-h-0 space-y-1.5 overflow-y-auto text-base">
        {sets && <p className="font-semibold">{describeSets(sets, left)}</p>}
        <p>{hint} {saved && <strong className="whitespace-nowrap">{status}</strong>}</p>
        {others.map(other => (
          <p key={other.judgeId} className="rounded-lg bg-amber-100 p-2 text-amber-950">
            {other.judgeId === judgeId ? 'Você' : 'Outro juiz'} marcou diferente, às {formatTouchTime(other.time)}: {endSentence(describeResult(rules, other, desk.getNames(other.ids)))}
          </p>
        ))}
        <QueueNotice onlyProblems />
      </div>
      <Footer>
        {!isConfirmed && <Main onClick={() => save(shown)}><Check />Está certo</Main>}
        <Second onClick={fix}>Corrigir</Second>
        {undo ? <Third onClick={undo.onClick}>Não acabou: {undo.label}</Third> : <Third onClick={() => setIsErasing(true)}>Apagar este resultado</Third>}
      </Footer>
      {isErasing && (
        <ConfirmDialog
          title={`Apagar o resultado: ${getGameLabel(rules, number).toLowerCase()}?`}
          description={`${endSentence(describeResult(rules, shown, names))} Volta para a lista do que falta.`}
          confirmLabel="Apagar" destructive onConfirm={() => save(null)} onClose={() => setIsErasing(false)}
        />
      )}
    </Screen>
  );
}
