import { type ReactNode, useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { ScoreFlips } from '@/components/venue/ScoreFlips';
import { useBackButton } from '@/hooks/useBackButton';
import { useKeys } from '@/hooks/useKeys';
import { askHowMany, formatPair, getPartLabel, namePart } from '@/lib/gameText';
import { addTouch, getLiveGame, type Touch, toTouches } from '@/lib/liveGame';
import { getGoal, getPart, listLongSets, type Pair, type Side, toSetScore } from '@/lib/sports';
import { MeasureKeypad } from '../MeasureKeypad';
import { AskPair } from './AskPair';
import { getTouchUnit } from './LiveBoard';
import { describeGame } from './NextGame';
import type { GameScreenProps } from './OpenGame';
import { Footer, Main, Screen, Second, Third } from './parts';
import { SetBoxes } from './SetBoxes';
import { bit, rich, t } from '@/i18n/t';

/** O placar que está no papel, set por set. Fecha sozinho quando alguém ganha. */
export function TypeScore({ desk, launch, game, ids, touches, setTouches }: GameScreenProps) {
  const { rules } = desk;
  const { sport, format, venue } = rules;
  const isKnockout = !!game.phase;
  const fixed = launch.view?.name === 'fix' ? launch.view.shown : null;
  /** Corrigindo, o resultado de antes continua valendo até o novo ficar completo */
  const [correction, setCorrection] = useState(() => fixed && toTouches(rules, fixed));
  const list = correction ?? touches;
  const live = getLiveGame(rules, list, isKnockout);
  const [picked, setPicked] = useState<number | null>(fixed && format.melhor_de === 1 ? 0 : null);
  const [hasPoints, setHasPoints] = useState(true);
  /** Um dos sets, escolhido entre os que já foram. Com um só, não há escolha. */
  const isPicked = picked !== null && format.melhor_de! > 1;
  const unpick = () => setPicked(null);
  useBackButton(isPicked ? 1 : 0, unpick);

  const names = desk.getNames(ids);
  const pieces = desk.getPieces(ids);
  const title = describeGame(desk, game);
  const opened = { number: game.number, ids };
  const screen = `digitar:${game.number}:${ids}`;

  const commit = (position: number, touch: Touch) => {
    // O que não cabe mais sai: com 2 x 0 não há 3º set
    const next = [...list.slice(0, position), touch, ...list.slice(position + 1)].reduce<Touch[]>((kept, item) => addTouch(rules, kept, item, isKnockout), []);
    setPicked(null);
    if (correction && getLiveGame(rules, next, isKnockout).step !== 'over') return setCorrection(next);
    setTouches(next);
    if (correction) launch.change({ game: opened });
  };
  const extra = list.length === 0
    ? { label: desk.isTeam ? t('Faltou uma equipe') : t('Alguém não veio'), onClick: () => launch.open({ view: { name: 'missing', number: game.number, ids } }) }
    : { label: t('Mais opções'), onClick: () => launch.open({ game: opened, view: { name: 'options' } }) };
  const common = { title, venue, pieces, names, pairs: desk.getPairs(ids), extra: correction ? undefined : extra };

  if (format.tempos) {
    if (live.step === 'tied') {
      return <AskPair {...common} key="penaltis" id={`${screen}:penaltis`} noun={sport.tieLabel!.toLowerCase()} intro={t`Empate, ${formatPair(live.points)}. `} known={fixed?.penalties} isDraw={() => t('Alguém tem de ganhar.')} onBack={() => (correction ? setCorrection([]) : setTouches([]))} onDone={score => commit(1, { type: 'penalties', score })} />;
    }
    const isDraw = () => sport.tie === 'penalties' ? undefined : t('Este jogo não acaba empatado: conte o desempate.');
    return <AskPair {...common} key="total" id={`${screen}:total`} noun={sport.unit.many} known={fixed?.score} isDraw={isDraw} onBack={launch.back} onDone={score => commit(0, { type: 'total', score })} />;
  }

  const index = picked ?? live.sets.length;
  const boxes = format.melhor_de! > 1 && <SetBoxes rules={rules} sets={live.sets} current={live.step === 'over' && picked === null ? null : index} pieces={pieces} onPick={correction && picked === null ? setPicked : undefined} />;

  if (correction && picked === null && live.step === 'over') {
    return (
      <Screen id={`corrigir:${game.number}`} title={title} question={t('O que está errado?')} onBack={launch.back}>
        <p className="text-base">{t`Toque ${getPart(rules).isMasculine ? bit`no` : bit`na`} ${getPart(rules).one} para digitar de novo.`}</p>
        {boxes}
        <CourtBoard venue={venue} label={title} className="game-board" sides={[pieces[0], pieces[1]]}><ScoreFlips score={live.wins} /></CourtBoard>
        <Footer><Second onClick={launch.back}>{t('Está tudo certo, voltar')}</Second></Footer>
      </Screen>
    );
  }

  const goal = getGoal(rules, index);
  const id = `${screen}:${index}`;
  const onBack = isPicked ? unpick : launch.back;
  if (!goal.to) {
    return (
      <AskPair
        {...common} key={index} id={id} noun={sport.unit.many} intro={`${getPartLabel(rules, index)}. `} known={live.sets[index] ?? undefined} isDraw={() => t('Alguém tem de ganhar.')}
        onBack={onBack} onDone={score => commit(index, { type: 'set', winner: score[0] > score[1] ? 0 : 1, score })}
      />
    );
  }
  return (
    <TypeSet
      {...common} key={`${index}:${list.length}`} rules={rules} id={id} index={index} boxes={boxes}
      // Set sem pontos não se junta com set com pontos
      asksPoints={goal.to > 1 && hasPoints && !live.sets.some((set, position) => set === null && position !== index)}
      onNoPoints={() => setHasPoints(false)} onBack={onBack} onDone={(winner, score) => commit(index, { type: 'set', winner, score })}
    />
  );
}

interface TypeSetProps extends Pick<GameScreenProps['desk'], 'rules'> {
  id: string;
  title: string;
  index: number;
  pieces: (CourtSide | null)[];
  names: [string, string];
  pairs: [boolean, boolean];
  boxes: ReactNode;
  /** Sem os pontos no papel, basta quem ganhou */
  asksPoints: boolean;
  onNoPoints: () => void;
  onBack: () => void;
  onDone: (winner: Side, score?: Pair) => void;
  extra?: { label: string; onClick: () => void };
}

/** Quem não acha os pontos na grade passa para a lista dos sets compridos e, dela, para o teclado */
type Scale = 'long' | 'keypad';

/** Um set: quem ganhou e quantos pontos o outro fez */
function TypeSet({ rules, id, title, index, pieces, names, pairs, boxes, asksPoints, onNoPoints, onBack, onDone, extra }: TypeSetProps) {
  const [winner, setWinner] = useState<Side | null>(null);
  /** Cada uma é um passo para voltar */
  const [scales, setScales] = useState<Scale[]>([]);
  const [digits, setDigits] = useState('');
  const scale = scales.at(-1) ?? 'grid';
  const open = (next: Scale) => setScales([...scales, next]);
  const back = () => { setDigits(''); if (scales.length > 0) setScales(scales.slice(0, -1)); else setWinner(null); };
  useBackButton(Number(winner !== null) + scales.length, back);
  const { venue } = rules;
  const goal = getGoal(rules, index);
  const setLabel = namePart(rules, index);
  /** Na bocha acaba em quem chega primeiro: não há set comprido, e os pontos são o próprio resultado */
  const isExact = goal.limit === goal.to;
  const pick = (side: Side) => asksPoints ? setWinner(side) : onDone(side);

  // No computador, com a folha do lado: a seta diz quem ganhou, e depois vêm os pontos e o Enter
  useKeys(key => {
    if (winner === null && (key === 'ArrowLeft' || key === 'ArrowRight')) pick(key === 'ArrowLeft' ? 0 : 1);
    else if (winner !== null && scale !== 'keypad' && /^\d$/.test(key)) { open('keypad'); setDigits(key); }
    else return false;
    return true;
  });

  if (winner === null) {
    return (
      <Screen id={id} title={title} question={t`Quem ganhou ${setLabel}?`} onBack={onBack}>
        {boxes}
        <p className="min-h-6 shrink-0 text-base leading-6">{rich`${asksPoints || goal.to === 1 ? bit`Toque em quem ganhou` : bit`Sem pontos: toque em quem ganhou`}${<span className="max-sm:hidden">{bit`, ou use as setas ← e →`}</span>}.`}</p>
        <CourtBoard venue={venue} label={title} className="game-board" sides={pieces.map((piece, side) => piece && { ...piece, onPick: () => pick(side as Side) }) as [CourtSide, CourtSide]} />
        <Footer>
          {asksPoints && !isExact && <Second onClick={onNoPoints}>{t('Não tenho os pontos')}</Second>}
          {extra && <Third onClick={extra.onClick}>{extra.label}</Third>}
        </Footer>
      </Screen>
    );
  }

  const loser: Side = winner === 0 ? 1 : 0;
  const unit = getTouchUnit(rules, index);
  const finish = (lost: number) => onDone(winner, toSetScore(goal, winner, lost));
  const numbers = Array.from({ length: isExact ? goal.to! : goal.to! - 1 }, (_, lost) => lost);
  const typed = digits === '' || Number(digits) >= (goal.limit ?? Infinity) ? null : toSetScore(goal, winner, Number(digits));
  return (
    <Screen id={`${id}:${winner}:${scale}`} title={title} question={scale === 'long' ? t`Como acabou ${setLabel}?` : askHowMany(names[loser], unit.many, pairs[loser])} onBack={back}>
      {boxes}
      <CourtBoard
        venue={venue} label={title} className="game-board"
        sides={pieces.map((piece, side) => piece && (side === winner ? { ...piece, result: typed ? String(typed[side]) : scale === 'grid' ? String(goal.to) : '✓' } : { ...piece, tone: 'target' as const, badge: digits || '?' })) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 gap-2 pt-1">
        {scale === 'grid' && (
          <div className={`score-grid ${numbers.length > 10 ? 'is-long' : ''}`} role="group" aria-label={askHowMany(names[loser], unit.many, pairs[loser])}>
            {numbers.map(lost => <button key={lost} type="button" className="score-key" onClick={() => finish(lost)}>{lost}</button>)}
            {!isExact && <button type="button" className="score-key" style={{ gridColumn: `span ${5 - (numbers.length % 5)}`, fontSize: 22 }} onClick={() => open('long')}>{t`${goal.to! - 1} ou mais`}</button>}
          </div>
        )}
        {scale === 'long' && (
          <div className="grid grid-cols-2 gap-2">
            {listLongSets(goal, winner).map(score => <button key={String(score)} type="button" className="score-key" onClick={() => finish(score[loser])}>{formatPair(score, winner)}</button>)}
            {!goal.limit && <button type="button" className="score-key" style={{ fontSize: 22 }} onClick={() => open('keypad')}>{t('Outro')}</button>}
          </div>
        )}
        {scale === 'keypad' && (
          <>
            <MeasureKeypad digits={digits} onChange={setDigits} onEnter={() => typed && finish(Number(digits))} isPaused={false} maxDigits={2} allowsZero />
            <Main onClick={() => finish(Number(digits))} isDisabled={!typed}>{typed ? t`OK, ${formatPair(typed, winner)}` : t`Digite os ${unit.many}`}</Main>
          </>
        )}
      </div>
    </Screen>
  );
}
