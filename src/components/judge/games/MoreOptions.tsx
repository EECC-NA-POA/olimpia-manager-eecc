import { useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { ChoiceList } from '@/components/ui/choice-list';
import { useBackButton } from '@/hooks/useBackButton';
import { getGameNoun } from '@/lib/gameText';
import { addTouch, type Touch } from '@/lib/liveGame';
import type { Side } from '@/lib/sports';
import { formatLeft, getPeriodMs, getSpent } from './GameClock';
import { writeDraft } from './gameDraft';
import { describeGame } from './NextGame';
import type { ClockProps, GameScreenProps } from './OpenGame';
import { Footer, Main, Screen, Second } from './parts';

type Step = 'menu' | 'gaveUp' | 'disqualified' | 'clock' | 'erase';

/** O que quase nunca se usa no meio do jogo */
export function MoreOptions({ desk, launch, game, ids, live, touches, setTouches, clock, onClock }: GameScreenProps & ClockProps) {
  const [step, setStep] = useState<Step>('menu');
  useBackButton(step === 'menu' ? 0 : 1, () => setStep('menu'));
  const { rules } = desk;
  const { sport, format } = rules;
  const { number } = game;
  const names = desk.getNames(ids);
  const pieces = desk.getPieces(ids);
  const isLive = launch.mode === 'ao-vivo';
  const title = describeGame(desk, game);
  const press = (touch: Touch) => { setTouches(addTouch(rules, touches, touch, !!game.phase)); launch.back(); };
  const shell = { title, onBack: step === 'menu' ? launch.back : () => setStep('menu') };

  if (step === 'gaveUp' || step === 'disqualified') {
    const leave = (side: Side) => press({ type: 'finish', winner: side === 0 ? 1 : 0, reason: step });
    return (
      <Screen {...shell} id={`opcoes:${step}`} question={step === 'gaveUp' ? 'Quem desistiu?' : 'Quem foi desclassificado?'}>
        <p className="text-base">Toque em quem sai. Quem fica ganha o que faltava.</p>
        <CourtBoard venue={rules.venue} label={title} className="game-board" sides={pieces.map((piece, side) => piece && { ...piece, onPick: () => leave(side as Side) }) as [CourtSide, CourtSide]} />
      </Screen>
    );
  }
  if (step === 'clock') {
    const length = getPeriodMs(format, live.index);
    const left = length - getSpent(clock);
    const add = (seconds: number) => onClock({ startedAt: null, spent: length - Math.min(length, Math.max(0, Math.ceil(left / 1000) * 1000 + seconds * 1000)) });
    return (
      <Screen {...shell} id="opcoes:relogio" question="Quanto falta?">
        <p className="py-4 text-center font-display text-7xl font-bold tabular-nums">{formatLeft(left)}</p>
        <Footer>
          <div className="grid grid-cols-2 gap-2">
            {[[60, '+1 minuto'], [-60, '−1 minuto'], [10, '+10 segundos'], [-10, '−10 segundos']].map(([seconds, label]) => <Second key={label} className="px-1" onClick={() => add(Number(seconds))}>{label}</Second>)}
          </div>
          <Main onClick={launch.back}>Pronto</Main>
        </Footer>
      </Screen>
    );
  }
  if (step === 'erase') {
    const { one, isMasculine } = getGameNoun(rules);
    const erase = () => {
      if (game.result) desk.save({ number, ids, outcome: null, isConfirmed: false });
      writeDraft(desk.judgeId, desk.modality.id, { number, ids }, null);
      launch.reset();
    };
    return (
      <Screen {...shell} id="opcoes:apagar" question={`Apagar ${isMasculine ? 'este' : 'esta'} ${one}?`}>
        <p className="text-base">Tudo o que você marcou some, e {isMasculine ? 'o' : 'a'} {one} volta para a lista do que falta.</p>
        <Footer>
          <Main className="bg-red-700 hover:bg-red-800" onClick={erase}>Apagar</Main>
          <Second onClick={() => setStep('menu')}>Não apagar</Second>
        </Footer>
      </Screen>
    );
  }

  // Os sets que acabaram ficam, e o resto se digita
  const typeRest = () => {
    setTouches(live.sets.flatMap((set): Touch[] => set ? [{ type: 'set', winner: set[0] > set[1] ? 0 : 1, score: set }] : []));
    launch.change({ mode: 'papel', game: { number, ids } });
  };
  const who = desk.isTeam ? 'Uma equipe' : 'Alguém';
  const choices = [
    ...(isLive && sport.serve ? [{ value: 'server', label: 'Trocar quem saca', run: () => press({ type: 'swapServer' }) }] : []),
    ...(isLive && !(format.ate || sport.unit === sport.part) ? [{ value: 'sides', label: 'Trocar lados', run: () => press({ type: 'swapSides' }) }] : []),
    ...(isLive && format.tempos ? [{ value: 'clock', label: 'Acertar o relógio', run: () => setStep('clock') }] : []),
    ...(isLive ? [{ value: 'type', label: 'Só digitar o placar', hint: format.tempos ? 'Você digita o placar final' : 'O que acabou fica. Digite o resto.', run: typeRest }] : []),
    { value: 'gaveUp', label: `${who} desistiu`, run: () => setStep('gaveUp') },
    { value: 'disqualified', label: 'Desclassificar', run: () => setStep('disqualified') },
    { value: 'leave', label: 'Sair e continuar depois', hint: 'Fica guardado neste aparelho', run: launch.close },
    { value: 'erase', label: 'Apagar e começar do zero', run: () => setStep('erase') },
  ];
  return (
    <Screen {...shell} id="opcoes:menu" question="Mais opções">
      <p className="text-base">{names[0]} contra {names[1]}</p>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto p-1">
        <ChoiceList label="Opções" choices={choices} value={null} onPick={value => choices.find(choice => choice.value === value)!.run()} />
      </div>
    </Screen>
  );
}
