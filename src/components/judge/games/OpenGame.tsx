import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { ScoreFlips } from '@/components/venue/ScoreFlips';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useWakeLock } from '@/hooks/useWakeLock';
import { describeProgress, describeTouch, endSentence, formatPair, getPartLabel, namePart } from '@/lib/gameText';
import type { Tournament, TournamentGame } from '@/lib/games';
import { addTouch, getLiveGame, type LiveGame, type Touch } from '@/lib/liveGame';
import { getGameNoun, toSentence } from '@/lib/planText';
import { type GameRules, getGoal, getPart, type Side } from '@/lib/sports';
import { AskPair } from './AskPair';
import { Finished, markWinner } from './Finished';
import { GameClock, getPeriodMs, getSpent } from './GameClock';
import { type Clock, followDraft, type GameDraft, type GameRef, isDraftSaved, STOPPED, writeDraft } from './gameDraft';
import { getTouchUnit, LiveBoard } from './LiveBoard';
import { MoreOptions } from './MoreOptions';
import { describeGame } from './NextGame';
import { Footer, Main, Screen, Second, Strip, Third, UndoButton } from './parts';
import { SetBoxes } from './SetBoxes';
import { TypeScore } from './TypeScore';
import type { GameLaunch, Ids } from './useGameLaunch';
import type { Desk } from './useGames';
import { bit, rich, t } from '@/i18n/t';

/** Dois toques no mesmo lado antes disto são o mesmo ponto */
const SAME_POINT_MS = 1000;

/** O que desfaz o fim do set ou do jogo */
function describeReturn(rules: GameRules, { index }: LiveGame, last?: Touch) {
  if (last?.type === 'close') return namePart(rules, index, true);
  const { one, isMasculine } = last?.type === 'point' ? getTouchUnit(rules, index) : getGameNoun(rules);
  return last?.type === 'point' ? t`tirar ${isMasculine ? bit`o último` : bit`a última`} ${one}` : t`voltar ${isMasculine ? bit`ao` : bit`à`} ${one}`;
}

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
  useEffect(() => followDraft(judgeId, modality.id, { number, ids }, setDraft), [judgeId, modality.id, number, ids]);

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
    const undo = { label: describeReturn(rules, live, touches.at(-1)), onClick: () => setTouches(touches.slice(0, -1)) };
    const own = { ...live.outcome!, number, ids, judgeId, isConfirmed: false, time: '' };
    return <Finished desk={desk} launch={launch} game={game} own={own} left={live.left} undo={canUndo ? undo : undefined} onConfirmed={onConfirmed} />;
  }
  return launch.mode === 'papel' ? <TypeScore {...shared} /> : <LiveScreen {...shared} clock={clock} onClock={next => write({ clock: next })} />;
}

export interface GameScreenProps extends Pick<OpenGameProps, 'desk' | 'launch' | 'game'> {
  ids: Ids;
  live: LiveGame;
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
  const part = namePart(rules, live.index);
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
  const screen = `ao-vivo:${game.number}:${ids}:${live.step}:${live.index}`;

  if (live.step === 'tied' && sport.tie === 'penalties') {
    return (
      <AskPair
        key="penaltis" id={screen} title={title} venue={rules.venue} pieces={pieces} names={names} noun={sport.tieLabel!.toLowerCase()}
        intro={t`Empate, ${formatPair(live.points)}. `} isDraw={() => t('Alguém tem de ganhar.')} onBack={undo}
        onDone={pair => press({ type: 'penalties', score: pair })}
      />
    );
  }

  if (live.step !== 'playing') {
    const isPull = sport.unit === sport.part;
    const order: Side[] = live.left === 0 ? [0, 1] : [1, 0];
    const lastSet = live.sets.at(-1);
    const winner: Side | null = live.step === 'break' && lastSet ? lastSet[0] > lastSet[1] ? 0 : 1 : null;
    const begin = t`${rules.format.tempos || live.step === 'break' ? bit`começar` : bit`continuar`} ${live.step === 'switch' ? bit`o jogo` : namePart(rules, live.index + 1)}`;
    const hint = live.step === 'tied' ? sport.tie === 'golden' ? t('Ganha quem queimar primeiro.') : t('Este jogo não pode acabar empatado. Vai para a prorrogação.')
      // Na mesa ninguém muda de cadeira: nem precisa dizer
      : live.step === 'break' && [isPull && `${toSentence(getPart(rules).many)}: ${formatPair(live.wins, live.left)}.`, live.isSwitchDue ? t('Agora trocam de lado.') : !isPull && t('Agora ninguém troca de lado.')].filter(Boolean).join(' ');
    const question = live.step === 'tied' ? t`Empate, ${formatPair(live.points)}`
      : live.step === 'switch' ? t('Hora de trocar de lado')
      : winner !== null ? t`${names[winner]} ${desk.getPairs(ids)[winner] ? bit`ganharam` : bit`ganhou`} ${part}`
      : t`Acabou ${part}`;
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
        {hint && <p className="text-[min(1rem,5vw)]">{hint}</p>}
        <Footer>
          {live.step === 'tied' ? <Main onClick={() => resume(false)}>{t('Continuar o jogo')}</Main> : live.isSwitchDue ? (
            <>
              <Main onClick={() => resume(true)}><ArrowLeftRight /><span>{t('Trocaram de lado:')}<br />{begin}</span></Main>
              <Second onClick={() => resume(false)}>{t`Não trocaram: ${begin}`}</Second>
            </>
          ) : <Main onClick={() => resume(false)}>{toSentence(begin)}</Main>}
          <Third onClick={undo}>{t`Não acabou: ${describeReturn(rules, live, last)}`}</Third>
        </Footer>
      </Screen>
    );
  }

  const goal = format.tempos ? null : getGoal(rules, live.index);
  const closes = !goal?.to;
  return (
    <Screen id={screen} title={title} question={t`${toSentence(getPartLabel(rules, live.index))}${goal?.to && goal.to > 1 ? bit`, até ${goal.to}` : bit``}`} onBack={launch.back}>
      {!isDraftSaved(desk.judgeId, desk.modality.id, { number: game.number, ids }) && <Strip isWarning>{t('Este celular não deixa guardar: não feche a página até acabar.')}</Strip>}
      {format.tempos ? <GameClock clock={clock} length={getPeriodMs(format, live.index)} onChange={onClock} />
        : format.melhor_de! > 1 && <SetBoxes rules={rules} sets={live.sets} left={live.left} current={live.index} pieces={pieces} />}
      <LiveBoard rules={rules} pieces={pieces} live={live} onPoint={score} />
      {live.server !== null && <p className="h-6 shrink-0 truncate text-center text-[min(1rem,5vw)] leading-6">{rich`Saca: ${<strong>{names[live.server]}</strong>}`}</p>}
      <p className="sr-only" role="status">{last?.type === 'point' && `${endSentence(describeTouch(rules, last, names, getTouchUnit(rules, live.index)))} ${names[0]} ${live.points[0]}, ${names[1]} ${live.points[1]}.`}</p>
      <div className="grid shrink-0 gap-2">
        <UndoButton label={last ? describeTouch(rules, last, names, getTouchUnit(rules, live.index)) : null} onClick={undo} />
        <div className="grid grid-cols-2 gap-2">
          {closes
            ? <Second onClick={() => press({ type: 'close' }, { startedAt: null, spent: getSpent(clock) })}>{t`Terminar ${part}`}</Second>
            : <Second onClick={() => press({ type: 'swapSides' })}>{t('Trocar lados')}</Second>}
          <Second onClick={() => launch.open({ game: { number: game.number, ids }, view: { name: 'options' } })}>{t('Mais opções')}</Second>
        </div>
      </div>
    </Screen>
  );
}
