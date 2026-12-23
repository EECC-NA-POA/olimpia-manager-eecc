import { useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { formatPair, getPartLabel } from '@/lib/gameText';
import { addTouch, getLiveGame, type Touch, toTouches } from '@/lib/liveGame';
import { getGoal, getPart, listLongSets, type Pair, type Side, toSetScore } from '@/lib/sports';
import { MeasureKeypad } from '../MeasureKeypad';
import { AskPair } from './AskPair';
import { getTouchUnit } from './LiveBoard';
import { describeGame } from './NextGame';
import type { GameScreenProps } from './OpenGame';
import { Footer, Main, Screen, Second, Third } from './parts';
import { SetBoxes } from './SetBoxes';

/** Pontos de quem perdeu: um toque na grade, a lista dos sets compridos ou, no fim, o teclado */
type Scale = 'grid' | 'long' | 'keypad';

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
  const [winner, setWinner] = useState<Side | null>(null);
  const [scale, setScale] = useState<Scale>('grid');
  const [digits, setDigits] = useState('');
  const [hasPoints, setHasPoints] = useState(true);

  const names = desk.getNames(ids);
  const pieces = desk.getPieces(ids);
  const title = describeGame(desk, game);
  const index = picked ?? live.sets.length;
  const setLabel = `${getPart(rules).isMasculine ? 'o' : 'a'} ${getPartLabel(rules, index)}`;
  const isStart = list.length === 0;

  const commit = (position: number, touch: Touch) => {
    // O que não cabe mais sai: com 2 x 0 não há 3º set
    const next = [...list.slice(0, position), touch, ...list.slice(position + 1)].reduce<Touch[]>((kept, item) => addTouch(rules, kept, item, isKnockout), []);
    setPicked(null);
    setWinner(null);
    setScale('grid');
    setDigits('');
    if (correction && getLiveGame(rules, next, isKnockout).step !== 'over') return setCorrection(next);
    setTouches(next);
    if (correction) launch.change({ game: game.number });
  };
  const extra = isStart
    ? { label: desk.isTeam ? 'Faltou uma equipe' : 'Alguém não veio', onClick: () => launch.open({ view: { name: 'missing', number: game.number, ids } }) }
    : { label: 'Mais opções', onClick: () => launch.open({ game: game.number, view: { name: 'options' } }) };
  const common = { title, venue, pieces, names, onClose: launch.close, extra: correction ? undefined : extra };

  if (format.tempos) {
    if (live.step === 'tied') {
      return <AskPair {...common} key="penaltis" id={`digitar:${game.number}:penaltis`} noun={sport.tieLabel!.toLowerCase()} intro={`Empate, ${formatPair(live.points)}. `} isDraw={() => 'Alguém tem de ganhar.'} onBack={() => (correction ? setCorrection([]) : setTouches([]))} onDone={score => commit(1, { type: 'penalties', score })} />;
    }
    const isDraw = () => sport.tie === 'penalties' ? undefined : 'Este jogo não acaba empatado: conte o desempate.';
    return <AskPair {...common} key="total" id={`digitar:${game.number}:total`} noun={sport.unit.many} isDraw={isDraw} onBack={launch.back} onDone={score => commit(0, { type: 'total', score })} />;
  }

  const boxes = format.melhor_de! > 1 && <SetBoxes rules={rules} sets={live.sets} current={live.step === 'over' && picked === null ? null : index} names={names} onPick={correction && picked === null ? setPicked : undefined} />;

  if (correction && picked === null && live.step === 'over') {
    return (
      <Screen id={`corrigir:${game.number}`} title={title} question="O que está errado?" onBack={launch.back} onClose={launch.close}>
        <p className="text-base">Toque {getPart(rules).isMasculine ? 'no' : 'na'} {getPart(rules).one} para digitar de novo.</p>
        {boxes}
        <CourtBoard venue={venue} label={title} className="game-board" sides={pieces.map((piece, side) => piece && { ...piece, result: String(live.wins[side]) }) as [CourtSide, CourtSide]} />
        <Footer><Second onClick={launch.back}>Está tudo certo, voltar</Second></Footer>
      </Screen>
    );
  }

  const goal = getGoal(rules, index);
  const id = `digitar:${game.number}:${index}:${winner}:${scale}`;
  if (!goal.to) {
    return (
      <AskPair
        {...common} key={index} id={id} noun={sport.unit.many} intro={`${getPartLabel(rules, index)}. `} isDraw={() => 'Alguém tem de ganhar.'}
        onBack={picked === null ? launch.back : () => setPicked(null)} onDone={score => commit(index, { type: 'set', winner: score[0] > score[1] ? 0 : 1, score })}
      />
    );
  }

  const asksPoints = goal.to > 1 && hasPoints && !live.sets.some((set, position) => set === null && position !== index);
  if (winner === null) {
    const pick = (side: Side) => asksPoints ? setWinner(side) : commit(index, { type: 'set', winner: side });
    return (
      <Screen id={id} title={title} question={`Quem ganhou ${setLabel}?`} onBack={picked === null || format.melhor_de === 1 ? launch.back : () => setPicked(null)} onClose={launch.close}>
        {boxes}
        <p className="h-6 shrink-0 text-base leading-6">{asksPoints || goal.to === 1 ? 'Toque em quem ganhou.' : 'Sem os pontos: toque só em quem ganhou.'}</p>
        <CourtBoard venue={venue} label={title} className="game-board" sides={pieces.map((piece, side) => piece && { ...piece, onPick: () => pick(side as Side) }) as [CourtSide, CourtSide]} />
        <Footer>
          {asksPoints && <Second onClick={() => setHasPoints(false)}>Não tenho os pontos</Second>}
          {common.extra && <Third onClick={extra.onClick}>{extra.label}</Third>}
        </Footer>
      </Screen>
    );
  }

  const loser: Side = winner === 0 ? 1 : 0;
  const unit = getTouchUnit(rules, index);
  const finish = (lost: number) => commit(index, { type: 'set', winner, score: toSetScore(goal, winner, lost) });
  const numbers = Array.from({ length: goal.to - 1 }, (_, lost) => lost);
  const longSets = listLongSets(goal, winner);
  const typed = digits === '' ? null : toSetScore(goal, winner, Number(digits));
  const back = () => { if (scale === 'grid') setWinner(null); else { setScale('grid'); setDigits(''); } };
  return (
    <Screen id={id} title={title} question={scale === 'long' ? `Como acabou ${setLabel}?` : `${names[loser]}: quantos ${unit.many}?`} onBack={back} onClose={launch.close}>
      {boxes}
      <CourtBoard
        venue={venue} label={title} className="game-board is-low"
        sides={pieces.map((piece, side) => piece && (side === winner ? { ...piece, result: typed ? String(typed[side]) : scale === 'grid' ? String(goal.to) : '?' } : { ...piece, tone: 'target' as const, badge: digits || '?' })) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 gap-2 pt-1">
        {scale === 'grid' && (
          <div className={`score-grid ${numbers.length > 10 ? 'is-long' : ''}`} role="group" aria-label={`Quantos ${unit.many} ${names[loser]} fez`}>
            {numbers.map(lost => <button key={lost} type="button" className="score-key" onClick={() => finish(lost)}>{lost}</button>)}
            <button type="button" className="score-key" style={{ gridColumn: `span ${5 - (numbers.length % 5)}`, fontSize: 22 }} onClick={() => setScale('long')}>{goal.to - 1} ou mais</button>
          </div>
        )}
        {scale === 'long' && (
          <div className="grid grid-cols-2 gap-2">
            {longSets.map((score: Pair) => <button key={String(score)} type="button" className="score-key" onClick={() => finish(score[loser])}>{formatPair(score, winner)}</button>)}
            {!goal.limit && <button type="button" className="score-key" style={{ fontSize: 22 }} onClick={() => setScale('keypad')}>Outro</button>}
          </div>
        )}
        {scale === 'keypad' && (
          <>
            <MeasureKeypad digits={digits} onChange={setDigits} onEnter={() => digits && finish(Number(digits))} isPaused={false} maxDigits={2} allowsZero />
            <Main onClick={() => finish(Number(digits))} isDisabled={!typed}>{typed ? `OK, ${formatPair(typed, winner)}` : `Digite os ${unit.many}`}</Main>
          </>
        )}
      </div>
    </Screen>
  );
}
