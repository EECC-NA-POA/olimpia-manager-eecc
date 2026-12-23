import { useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { ScoreFlips } from '@/components/venue/ScoreFlips';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useWakeLock } from '@/hooks/useWakeLock';
import { capitalize, describeProgress, describeTouch, endSentence, formatPair, getPartLabel } from '@/lib/gameText';
import type { Tournament, TournamentGame } from '@/lib/games';
import { addTouch, getLiveGame, type Touch } from '@/lib/liveGame';
import { agree } from '@/lib/names';
import { getGoal, getPart, type Side } from '@/lib/sports';
import { AskPair } from './AskPair';
import { Finished, markWinner } from './Finished';
import { GameClock, getPeriodMs, getSpent } from './GameClock';
import { type Clock, type GameDraft, type GameRef, isDraftSaved, STOPPED, writeDraft } from './gameDraft';
import { getTouchUnit, LiveBoard } from './LiveBoard';
import { MoreOptions } from './MoreOptions';
import { describeGame } from './NextGame';
import { Footer, Main, Screen, Second, Strip, Third, UndoButton } from './parts';
import { SetBoxes } from './SetBoxes';
import { TypeScore } from './TypeScore';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';

/** Dois toques no mesmo lado antes disto são o mesmo ponto */
const SAME_POINT_MS = 1000;

interface OpenGameProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  onConfirmed: (done: GameRef, after: Tournament) => void;
}

/** O jogo aberto, ao vivo ou digitado do papel. Tudo sai da lista de toques, guardada no aparelho a cada um. */
export function OpenGame({ desk, launch, game, onConfirmed }: OpenGameProps) {
  const { rules, judgeId, modality } = desk;
  const { number, sides } = game;
  const isKnockout = !!game.phase;
  const [draft, setDraft] = useState<GameDraft>(() => desk.findDraft(game) ?? { ids: sides.map(({ id }) => id) as Ids, touches: [], clock: STOPPED });
  const { ids, touches, clock } = draft;
  const live = getLiveGame(rules, touches, isKnockout);
  usePauseRefresh(live.step !== 'over');

  const write = (next: Partial<GameDraft>) => {
    setDraft({ ...draft, ...next });
    writeDraft(judgeId, modality.id, { number, ids }, { ...draft, ...next });
  };
  /** O resultado sobe assim que o jogo acaba, como provisório. Desfazer o fim apaga. */
  const setTouches = (next: Touch[], nextClock = clock) => {
    const { outcome } = getLiveGame(rules, next, isKnockout);
    write({ touches: next, clock: nextClock });
    if (outcome || live.outcome) desk.save({ number, ids, outcome, isConfirmed: false });
  };

  const shared = { desk, launch, game, ids, live, touches, setTouches };
  if (launch.view?.name === 'options') return <MoreOptions {...shared} clock={clock} onClock={next => write({ clock: next })} />;
  if (live.step === 'over' && launch.view?.name !== 'fix') {
    // A luta é um toque só: não há jogo para continuar
    const canUndo = launch.mode === 'ao-vivo' && !rules.sport.moves;
    return <Finished desk={desk} launch={launch} game={game} isMine left={live.left} onUndo={canUndo ? () => setTouches(touches.slice(0, -1)) : undefined} onConfirmed={onConfirmed} />;
  }
  return launch.mode === 'papel' ? <TypeScore {...shared} /> : <LiveScreen {...shared} clock={clock} onClock={next => write({ clock: next })} />;
}

export interface GameScreenProps extends Pick<OpenGameProps, 'desk' | 'launch' | 'game'> {
  ids: Ids;
  live: ReturnType<typeof getLiveGame>;
  touches: Touch[];
  setTouches: (touches: Touch[], clock?: Clock) => void;
}

export interface ClockProps {
  clock: Clock;
  onClock: (clock: Clock) => void;
}

function LiveScreen({ desk, launch, game, ids, live, touches, setTouches, clock, onClock }: GameScreenProps & ClockProps) {
  useWakeLock();
  const lastPoint = useRef<{ side: Side; at: number }>();
  const { rules } = desk;
  const { sport, format } = rules;
  const names = desk.getNames(ids);
  const pieces = desk.getPieces(ids);
  const title = describeGame(desk, game);
  const part = getPartLabel(rules, live.index);
  const last = touches.at(-1);

  const press = (touch: Touch, nextClock?: Clock) => setTouches(addTouch(rules, touches, touch, !!game.phase), nextClock);
  const undo = () => {
    lastPoint.current = undefined;
    // Sem quem saca, o jogo ainda não começou
    if (last?.type === 'serve') { setTouches([]); launch.back(); } else setTouches(touches.slice(0, -1), clock);
  };
  const score = (side: Side, value?: number) => {
    const at = performance.now();
    if (lastPoint.current?.side === side && at - lastPoint.current.at < SAME_POINT_MS) return;
    lastPoint.current = { side, at };
    navigator.vibrate?.(30);
    press({ type: 'point', side, value });
  };
  const running = (): Clock => ({ startedAt: format.tempos ? Date.now() : null, spent: 0 });
  const resume = (hasSwitched: boolean) => press({ type: 'resume', hasSwitched }, live.step === 'switch' ? clock : running());
  const screen = `ao-vivo:${game.number}:${live.step}:${live.index}`;

  if (live.step === 'tied' && sport.tie === 'penalties') {
    return (
      <AskPair
        key="penaltis" id={screen} title={title} venue={rules.venue} pieces={pieces} names={names} noun={sport.tieLabel!.toLowerCase()}
        intro={`Empate, ${formatPair(live.points)}. `} isDraw={() => 'Alguém tem de ganhar.'} onBack={undo}
        onDone={pair => press({ type: 'penalties', score: pair })}
      />
    );
  }

  if (live.step !== 'playing') {
    const isPull = sport.unit === sport.part;
    const order: Side[] = live.left === 0 ? [0, 1] : [1, 0];
    const lastSet = live.sets.at(-1);
    const winner: Side | null = live.step === 'break' && lastSet ? lastSet[0] > lastSet[1] ? 0 : 1 : null;
    const nextPart = getPartLabel(rules, live.index + 1);
    const begin = `${rules.format.tempos || live.step === 'break' ? 'começar' : 'continuar'} ${live.step === 'switch' ? 'o jogo' : `${getPart(rules).isMasculine ? 'o' : 'a'} ${nextPart}`}`;
    const hint = live.step === 'tied' ? sport.tie === 'golden' ? 'Ganha quem queimar primeiro.' : 'Este jogo não pode acabar empatado. Vai para a prorrogação.'
      // Na mesa ninguém muda de cadeira: nem precisa dizer
      : live.step === 'break' && [isPull && `${capitalize(getPart(rules).many)}: ${formatPair(live.wins, live.left)}.`, live.isSwitchDue ? 'Agora trocam de lado.' : !isPull && 'Agora ninguém troca de lado.'].filter(Boolean).join(' ');
    const question = live.step === 'tied' ? `Empate, ${formatPair(live.points)}`
      : live.step === 'switch' ? 'Hora de virar de lado'
      : winner !== null ? `${agree(names[winner], 'ganhou', 'ganharam')} ${getPart(rules).isMasculine ? 'o' : 'a'} ${part}`
      : `Acabou ${getPart(rules).isMasculine ? 'o' : 'a'} ${part}`;
    return (
      <Screen id={screen} title={title} question={question}>
        {format.melhor_de! > 1 && <SetBoxes rules={rules} sets={live.sets} left={live.left} current={live.step === 'switch' ? live.index : live.index + 1} pieces={pieces} />}
        <CourtBoard
          venue={rules.venue} label={describeProgress(rules, live, names)} className="game-board" pulledTo={rules.venue === 'tug' && winner !== null ? (order[0] === winner ? 0 : 1) : undefined}
          sides={order.map(side => side === winner ? markWinner(pieces[side]) : pieces[side]) as [CourtSide, CourtSide]}
        >
          {/* No cabo, a fita no meio mostra quem puxou */}
          {!isPull && <ScoreFlips score={live.points} left={live.left} />}
        </CourtBoard>
        {hint && <p className="text-base">{hint}</p>}
        <Footer>
          {live.step === 'tied' ? <Main onClick={() => resume(false)}>Continuar o jogo</Main> : live.isSwitchDue ? (
            <>
              <Main onClick={() => resume(true)}><ArrowLeftRight /><span>Viraram de lado:<br />{begin}</span></Main>
              <Second onClick={() => resume(false)}>Não viraram: {begin}</Second>
            </>
          ) : <Main onClick={() => resume(false)}>{capitalize(begin)}</Main>}
          <Third onClick={undo}>{last?.type === 'close' ? `Não acabou: voltar ${getPart(rules).isMasculine ? 'ao' : 'à'} ${part}` : `Não acabou: tirar ${getTouchUnit(rules, live.index).isMasculine ? 'o último' : 'a última'} ${getTouchUnit(rules, live.index).one}`}</Third>
        </Footer>
      </Screen>
    );
  }

  const goal = format.tempos ? null : getGoal(rules, live.index);
  const closes = !goal?.to;
  return (
    <Screen id={screen} title={title} question={`${capitalize(part)}${goal?.to && goal.to > 1 ? `, até ${goal.to}` : ''}`} onBack={launch.back}>
      {!isDraftSaved(desk.judgeId, desk.modality.id, { number: game.number, ids }) && <Strip isWarning>Este celular não deixa guardar: não feche a página até acabar.</Strip>}
      {format.tempos ? <GameClock clock={clock} length={getPeriodMs(format, live.index)} onChange={onClock} />
        : format.melhor_de! > 1 && <SetBoxes rules={rules} sets={live.sets} left={live.left} current={live.index} pieces={pieces} />}
      <LiveBoard rules={rules} pieces={pieces} live={live} onPoint={score} />
      {live.server !== null && <p className="h-6 shrink-0 truncate text-center text-base leading-6">Saca: <strong>{names[live.server]}</strong></p>}
      <p className="sr-only" role="status">{last?.type === 'point' && `${endSentence(describeTouch(rules, last, names, getTouchUnit(rules, live.index)))} ${names[0]} ${live.points[0]}, ${names[1]} ${live.points[1]}.`}</p>
      <div className="grid shrink-0 gap-2">
        <UndoButton label={last ? describeTouch(rules, last, names, getTouchUnit(rules, live.index)) : null} onClick={undo} />
        <div className="grid grid-cols-2 gap-2">
          {closes
            ? <Second onClick={() => press({ type: 'close' }, { startedAt: null, spent: getSpent(clock) })}>Terminar {getPart(rules).isMasculine ? 'o' : 'a'} {part}</Second>
            : <Second onClick={() => press({ type: 'swapSides' })}>Trocar lados</Second>}
          <Second onClick={() => launch.open({ game: game.number, view: { name: 'options' } })}>Mais opções</Second>
        </div>
      </div>
    </Screen>
  );
}
