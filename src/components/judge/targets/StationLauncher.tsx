import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ShotStrip } from '@/components/venue/ShotStrip';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import type { ScoreChanges } from '@/lib/api/scores';
import { listLanes } from '@/lib/heats';
import { toSentence } from '@/lib/planText';
import { DISQUALIFIED, isConfirmed, MISSED, PASS, SITUATION_KEY } from '@/lib/scoring';
import { getDraftKey, getMissingRounds, getOpenRound, getSeriesChanges, isPending, type Shooter, type StationState } from '@/lib/targetLaunch';
import { describeTargetLane, formatPoints, getPositionLabel, getShotKeys, getTargetWords, readLane, usesLetters, type Station } from '@/lib/targets';
import { LauncherScreen } from '../LauncherShell';
import { QueueNotice } from '../QueueNotice';
import { LaunchHeader } from './LaunchHeader';
import { LetterRow } from './LetterRow';
import { PersonPaper } from './PersonPaper';
import { keepSum, readEntry, readSum, undoEntry, writeShots, writeSum } from './roundEntry';
import { ShotPad } from './ShotPad';
import { SumPad } from './SumPad';
import { Sums, TargetStage } from './TargetStage';
import type { Seat, TargetLaunch } from './useTargetLaunch';
import { WhoPicker } from './WhoPicker';
import { bit, rich, t, tSaved } from '@/i18n/t';

/** O que se faz depois de conferir a série */
const NEXT_MOVE = { target: t('de tirar as flechas'), range: t('de trocar os cartões'), bowling: null, pegs: t('de tirar as argolas') };
/** Os botões de baixo: com a letra do aparelho grande, o texto quebra em vez de vazar */
const SMALL_BUTTON = 'h-12 whitespace-normal px-0.5 leading-tight';

type Question = 'more' | 'rounds' | 'who' | 'disqualify' | null;
type Option = 'rounds' | 'who' | 'disqualify' | 'return' | 'leave';

interface StationLauncherProps {
  launch: TargetLaunch;
  turn: number;
  station: Station;
  /** Voltar para escolher outro alvo ou outro turno. Sem isto só existe este. */
  onLeave?: () => void;
  /** O alvo terminou */
  onDone: () => void;
  doneLabel: string;
}

/** Um alvo, uma série por vez: o juiz toca o que cada pessoa fez, confere e só então abre a próxima série */
export function StationLauncher({ launch, turn, station, onLeave, onDone, doneLabel }: StationLauncherProps) {
  const { rules, rounds, calculation, device, updateDevice, save, hasPlan, clearSituation, stations } = launch;
  const words = getTargetWords(rules.venue, rules.shots);
  const keys = getShotKeys(rules);
  const stationKey = `${turn}:${station.key}`;
  const seats = launch.getSeats(turn, station);
  const shooters = seats.flatMap(({ shooter }) => shooter ?? []);

  const saved = launch.getState(turn, station);
  const state: StationState = saved ?? { round: getOpenRound(shooters, rounds, { absent: [], late: {} }) ?? (shooters.length > 0 ? rounds : 1), absent: [], late: {}, later: [], steps: [] };
  const { round, steps, ...line } = state;
  const update = (next: Partial<StationState>) => updateDevice(current => ({ ...current, stations: { ...current.stations, [stationKey]: { ...state, ...next } } }));
  // A série do título não pode mudar sozinha quando chega a nota de outro juiz
  useEffect(() => { if (!saved) update({}); });

  /** De quem é a vez, em roda, depois de `after`, que já acabou. Sem montagem, a letra que ninguém disse de quem é também chama. */
  const findNext = (next: StationState, after: number | null = null): number | null => {
    const start = seats.findIndex(({ lane }) => lane === after);
    return [...seats.slice(start + 1), ...seats.slice(0, Math.max(start, 0))].find(({ shooter, isNobody }) => shooter
      ? isPending(shooter, next, next.round)
      : !hasPlan && !isNobody && shooters.length < launch.shooters.length)?.lane ?? null;
  };
  const [lane, setLane] = useState(() =>
    seats.find(({ shooter }) => shooter && device.drafts[getDraftKey(shooter.id, round)])?.lane ?? findNext(state) ?? (shooters.length === 0 ? seats[0].lane : null));
  const [isOver, setIsOver] = useState(() => lane === null && getOpenRound(shooters, rounds, line) === null);
  const [question, setQuestion] = useState<Question>(null);
  const [hint, setHint] = useState<string[]>([]);
  /** Lançando de uma vez as séries que faltaram a alguém */
  const [fixing, setFixing] = useState<string | null>(null);

  const seat = seats.find(current => current.lane === lane);
  const shooter = seat?.shooter;
  const entry = shooter && readEntry(launch, shooter, round);
  const digits = shooter ? readSum(launch, shooter, round) : '';
  usePauseRefresh(question !== null || digits !== '' || (!!entry && !entry.isDone && entry.shots.length > 0));

  const title = t`${toSentence(station.label)}, ${words.round.one} ${round} de ${rounds}`;
  const turnText = launch.turnCount > 1 ? t`Turno ${turn}` : '';
  const goTo = (next: number | null) => { setLane(next); setHint([]); setQuestion(null); };
  // Quem abriu alguém para corrigir volta para a conferência. Quem lança as séries que faltaram, para os totais.
  const isFixing = fixing !== null || (lane !== null && shooters.length > 0 && findNext(state) === null);
  useBackButton(isFixing ? 1 : 0, () => { if (fixing) setFixing(null); else goTo(null); });
  const addStep = (id: string, shots: string[], changed: ScoreChanges) => [...steps, { id, lane: lane!, before: { round, ...line }, shots, saved: changed }];

  const type = (shots: string[]) => {
    if (!shooter || !entry || !seat) return;
    const { isOver: isComplete, saved: changed } = writeShots(launch, shooter, { turn, lane: seat.lane }, round, shots);
    update({ steps: addStep(shooter.id, entry.shots, changed) });
    setHint([]);
    if (isComplete && !entry.saved) goTo(findNext(state, seat.lane));
  };
  const typeSum = (sum: number) => {
    if (!shooter || !entry || !seat) return;
    update({ steps: addStep(shooter.id, entry.shots, writeSum(launch, shooter, { turn, lane: seat.lane }, round, sum)) });
    goTo(findNext(state, seat.lane));
  };
  const undo = () => {
    const step = steps.at(-1);
    const person = step && shooters.find(({ id }) => id === step.id);
    if (!step || !person) return;
    undoEntry(launch, person, { turn, lane: step.lane }, step.before.round, step);
    update({ ...step.before, steps: steps.slice(0, -1) });
    setIsOver(false);
    goTo(step.lane);
  };

  const pickSeat = ({ lane: next, shooter: person }: Seat) => {
    // Quem não estava chegou: entra na série que está valendo
    if (person && line.absent.includes(person.id)) {
      update({ absent: line.absent.filter(id => id !== person.id), late: { ...line.late, [person.id]: round }, steps: [...steps, { id: person.id, lane: next, before: { round, ...line }, shots: [], saved: {} }] });
    }
    goTo(next);
  };
  const markAbsent = () => {
    if (!shooter || !seat) return;
    const absent = [...line.absent, shooter.id];
    const others = shooters.filter(({ id }) => !absent.includes(id));
    // Sem nada lançado aqui, a série certa é a de quem está na linha: é o que acerta quem trocou de aparelho.
    // Sem montagem, dizer quem está na letra apaga os toques, e a série continua sendo a do título.
    const next = { ...state, absent, round: steps.length > 0 || !hasPlan ? round : getOpenRound(others, rounds, line) ?? round };
    update({ ...next, steps: addStep(shooter.id, entry?.shots ?? [], {}) });
    goTo(findNext(next, seat.lane));
  };
  const goToRound = (next: number) => {
    const state2 = { ...state, round: next, steps: [] };
    update(state2);
    setIsOver(false);
    goTo(findNext(state2) ?? shooters.map(({ id }) => seats.find(({ shooter: person }) => person?.id === id)!.lane).at(0) ?? null);
  };
  /** A série está certa: abre a próxima, ou mostra os totais */
  const openNext = () => {
    const next = getOpenRound(shooters, rounds, line);
    if (next === null) return setIsOver(true);
    goToRound(next);
  };
  const setSituation = (text: string) => {
    if (!shooter || !seat) return;
    const changed = save(shooter, { turn, lane: seat.lane }, { [SITUATION_KEY]: { value: 0, text } });
    update({ steps: addStep(shooter.id, entry?.shots ?? [], changed) });
    goTo(findNext(state, seat.lane));
  };
  const pickPerson = (id: string) => {
    if (!seat) return;
    launch.seat(turn, seat.lane, id);
    // "Desfazer" abriria a letra em que agora está outra pessoa
    update({ steps: [] });
    goTo(id ? seat.lane : findNext(state, seat.lane));
  };

  const fixingSeat = seats.find(({ shooter: person }) => person?.id === fixing);
  if (fixingSeat?.shooter) {
    return (
      <PersonPaper
        launch={launch} shooter={fixingSeat.shooter} spot={{ turn, lane: fixingSeat.lane }}
        title={toSentence(describeTargetLane(rules, fixingSeat.lane))} detail={turnText}
        onDone={() => setFixing(null)}
      />
    );
  }

  if (isOver && lane === null) {
    // Com uma pessoa por alvo, o juiz cuida de vários: "Alvos 1 a 3 terminaram"
    const doneTitle = t`${toSentence(station.label)} ${rules.perTarget === 1 && station.lanes.length > 1 ? bit`terminaram` : bit`terminou`}`;
    return (
      <LauncherScreen title={doneTitle} description={turnText || t('Os totais')} screen={`fim:${stationKey}`} header={<LaunchHeader launch={launch} title={doneTitle} detail={turnText} />}>
        <QueueNotice onlyProblems />
        <ul className="space-y-2">
          {seats.map(({ lane: own, shooter: person }) => person && (
            <li key={own} className="flex min-h-12 items-center gap-3 rounded-lg border bg-white px-3">
              <Letter rules={rules} lane={own} />
              <span className="line-clamp-2 min-w-0 flex-1 break-words leading-tight">{person.name}</span>
              <strong className="shrink-0 font-display text-3xl tabular-nums">{person.situation ? <span className="font-sans text-sm font-medium">{tSaved(person.situation)}</span> : formatPoints(person.total)}</strong>
            </li>
          ))}
        </ul>
        {seats.map(({ lane: own, shooter: person }) => person && !line.later.includes(person.id) && getMissingRounds(person).length > 0 && (
          <Missing
            key={own}
            shooter={person}
            words={words}
            onMissed={() => save(person, { turn, lane: own }, { [SITUATION_KEY]: { value: 0, text: MISSED } })}
            onLater={() => update({ later: [...line.later, person.id] })}
            onSkip={() => save(person, { turn, lane: own }, getMissingRounds(person).reduce<ScoreChanges>((changes, missing) => ({ ...changes, ...getSeriesChanges(rules, calculation.parts, person.values, missing, PASS) }), {}))}
            onFix={() => setFixing(person.id)}
          />
        ))}
        <div className="mt-auto grid gap-2 pt-2">
          <Button size="lg" className="h-14 text-lg" onClick={onDone}>{doneLabel}</Button>
          <Button variant="ghost" onClick={() => setQuestion('rounds')}>{t`Corrigir uma ${words.round.one}`}</Button>
        </div>
        {question === 'rounds' && <RoundPicker rounds={rounds} label={words.round.one} shooters={shooters} onPick={goToRound} onClose={() => setQuestion(null)} />}
      </LauncherScreen>
    );
  }

  if (lane === null || !seat) {
    return (
      <LauncherScreen title={title} description={t('Confira a série')} screen={`conferir:${stationKey}:${round}`} header={<LaunchHeader launch={launch} title={title} detail={turnText} />}>
        <p className="text-lg font-bold">{t('Confira antes')} {rules.venue && NEXT_MOVE[rules.venue] || t`da próxima ${words.round.one}`}</p>
        <QueueNotice onlyProblems />
        <ul className="space-y-2">
          {seats.map(current => {
            const { lane: own, shooter: person } = current;
            const series = person?.series[round - 1];
            return person && (
              <li key={own}>
                <button type="button" className="range-check" onClick={() => pickSeat(current)} aria-label={t`${person.name}, ${series ? formatPoints(series.sum) : bit`sem nota`}. Corrigir`}>
                  <Letter rules={rules} lane={own} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 break-words leading-tight">{person.name}</span>
                    {series ? <ShotStrip venue={rules.venue} series={series} /> : <span className="block text-sm text-gray-700">{person.situation ? tSaved(person.situation) : t('Não está aqui')}</span>}
                  </span>
                  <strong className="shrink-0 font-display text-4xl tabular-nums">{series && !series.isSkipped ? formatPoints(series.sum) : ''}</strong>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto grid gap-2 pt-2">
          <Button size="lg" className="h-14 text-lg" onClick={openNext}>{t('Está certo')}</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className={SMALL_BUTTON} disabled={steps.length === 0} onClick={undo}>{t('Desfazer')}</Button>
            {onLeave && stations.length > 1
              ? <Button variant="outline" className={SMALL_BUTTON} onClick={() => { openNext(); onLeave(); }}>{t`Certo, outr${words.place.isMasculine ? bit`o` : bit`a`} ${words.place.one}`}</Button>
              : <Button variant="outline" className={SMALL_BUTTON} onClick={() => setQuestion('rounds')}>{t`Outra ${words.round.one}`}</Button>}
          </div>
        </div>
        {question === 'rounds' && <RoundPicker rounds={rounds} label={words.round.one} shooters={shooters} onPick={goToRound} onClose={() => setQuestion(null)} />}
      </LauncherScreen>
    );
  }

  const letters = seats.length > 1 && (
    <LetterRow
      rules={rules}
      seats={seats}
      current={lane}
      onPick={pickSeat}
      getText={({ shooter: person, isNobody }) => {
        if (!person) return isNobody || hasPlan ? t('vaga') : '';
        if (line.absent.includes(person.id) || person.situation) return t('fora');
        const { isDone, sum, saved: series } = readEntry(launch, person, round);
        return !isDone ? '' : series?.isSkipped ? t('não') : formatPoints(sum);
      }}
    />
  );
  const letterName = toSentence(describeTargetLane(rules, lane));

  if (!shooter || !entry) {
    return (
      <LauncherScreen title={title} description={t`Quem está em ${letterName}?`} screen={`quem:${stationKey}:${lane}`} header={<LaunchHeader launch={launch} title={title} detail={turnText} />}>
        {letters}
        <p className="text-lg font-bold">{getWhoQuestion(rules, lane)}</p>
        <WhoPicker launch={launch} seat={seat} onPick={pickPerson} onNobody={() => pickPerson('')} />
      </LauncherScreen>
    );
  }

  const isAbsent = line.absent.includes(shooter.id);
  const note = shooter.situation ? t`${tSaved(shooter.situation)}. Se lançar, volta a valer.`
    : launch.getOwn(shooter.id).some(({ values }) => isConfirmed(values)) ? t('Já foi conferido. Se mudar, precisa conferir de novo.')
    : [shooter.number && t`Nº ${shooter.number}`, shooter.branchName].filter(Boolean).join(', ') || letterName;
  const options: Choice<Option>[] = [
    { value: 'rounds', label: t`Ir para outra ${words.round.one}`, hint: t('Para corrigir, ou se o número lá em cima não é o certo') },
    { value: 'who', label: t('Trocar quem está aqui'), hint: t('O que já foi lançado continua com quem fez') },
    ...(onLeave ? [{ value: 'leave' as const, label: t`Trocar de ${stations.length > 1 ? words.place.one : bit`turno`}`, hint: t('O que já foi digitado fica guardado') }] : []),
    shooter.situation
      ? { value: 'return', label: t('Voltar a valer'), hint: t`Está como: ${tSaved(shooter.situation)}` }
      : { value: 'disqualify', label: t('Desclassificar'), hint: t('Fica sem resultado') },
  ];
  const pickOption = (option: Option) => {
    if (option === 'leave') onLeave!();
    else if (option === 'return') { save(shooter, { turn, lane }, clearSituation); setQuestion(null); }
    else setQuestion(option);
  };

  return (
    <LauncherScreen title={title} description={`${shooter.name}, ${letterName}`} screen={`${stationKey}:${round}:${lane}:${shooter.id}`} header={<LaunchHeader launch={launch} title={title} detail={turnText} />}>
      {letters}
      <div key={shooter.id} className="range-name" aria-live="polite">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-xl font-bold leading-6">{shooter.name}</p>
          <p className="truncate text-sm text-gray-700">{note}</p>
        </div>
        <Sums sum={keys ? entry.sum : null} total={entry.total} className={keys ? 'is-small' : 'is-small is-tight'} />
      </div>
      <TargetStage rules={rules} shots={entry.shots} sum={entry.sum} total={entry.total} isTight={!keys} onHint={setHint} />
      {keys
        ? <ShotPad key={`${shooter.id}:${round}`} rules={rules} round={round} shots={entry.shots} isDone={entry.isDone} hint={hint} isPaused={question !== null} onShot={type} onUndo={undo} />
        : <SumPad key={`${shooter.id}:${round}`} max={rules.max} saved={entry.saved?.sum ?? null} digits={digits} onChange={next => keepSum(launch, shooter, round, next)} isPaused={question !== null} onSave={typeSum} />}
      <div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" className={SMALL_BUTTON} data-instant disabled={steps.length === 0} onClick={undo}>{t('Desfazer')}</Button>
        {entry.isDone || isAbsent || shooter.situation
          ? <Button type="button" className={SMALL_BUTTON} onClick={() => goTo(findNext(state, lane))}>{t('Pronto')}</Button>
          : <Button type="button" variant="outline" className={SMALL_BUTTON} onClick={markAbsent}>{t('Não está aqui')}</Button>}
        <Button type="button" variant="outline" className={SMALL_BUTTON} onClick={() => setQuestion('more')}>{t('Mais')}</Button>
      </div>

      {(question === 'more' || question === 'who') && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">{question === 'who' ? getWhoQuestion(rules, lane) : shooter.name}</DialogTitle>
              <DialogDescription>{letterName}</DialogDescription>
            </DialogHeader>
            {question === 'more'
              ? <ChoiceList label={t('Opções')} choices={options} value={null} onPick={pickOption} />
              : <WhoPicker launch={launch} seat={seat} onPick={pickPerson} onNobody={() => pickPerson('')} />}
          </DialogContent>
        </Dialog>
      )}
      {question === 'rounds' && <RoundPicker rounds={rounds} label={words.round.one} shooters={shooters} onPick={goToRound} onClose={() => setQuestion(null)} />}
      {question === 'disqualify' && (
        <ConfirmDialog
          title={t('Desclassificar?')}
          description={<>{rich`${<strong>{shooter.name}</strong>} fica sem resultado. Dá para desfazer.`}</>}
          confirmLabel={t('Desclassificar')}
          destructive
          onConfirm={() => setSituation(DISQUALIFIED)}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherScreen>
  );
}

const getWhoQuestion = (rules: TargetLaunch['rules'], lane: number) => {
  const { target, position } = readLane(lane);
  const { place } = getTargetWords(rules.venue, rules.shots);
  const label = getPositionLabel(rules.venue, position);
  if (rules.perTarget === 1) return t`Quem está ${place.isMasculine ? bit`no` : bit`na`} ${place.one} ${target}?`;
  return usesLetters(rules.venue) ? t`Quem está na letra ${label}?` : t`Quem é o ${position}º a jogar?`;
};

const Letter = ({ rules, lane }: { rules: TargetLaunch['rules']; lane: number }) => {
  const { target, position } = readLane(lane);
  return <span className="range-badge">{rules.perTarget === 1 ? target : getPositionLabel(rules.venue, position)}</span>;
};

interface RoundPickerProps {
  rounds: number;
  label: string;
  shooters: Shooter[];
  onPick: (round: number) => void;
  onClose: () => void;
}

/** Ir para outra série, para corrigir ou para acertar o número */
function RoundPicker({ rounds, label, shooters, onPick, onClose }: RoundPickerProps) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t`Qual ${label}?`}</DialogTitle>
          <DialogDescription>{t('Toque para abrir.')}</DialogDescription>
        </DialogHeader>
        <ChoiceList
          label={toSentence(label)}
          choices={listLanes(rounds).map(round => {
            const done = shooters.filter(({ series }) => series[round - 1]).length;
            return { value: String(round), label: t`${round}ª ${label}`, hint: done === 0 ? t('Ninguém fez ainda') : t`${done} de ${shooters.length} já ${done === 1 ? bit`fez` : bit`fizeram`}` };
          })}
          value={null}
          onPick={round => onPick(Number(round))}
        />
      </DialogContent>
    </Dialog>
  );
}

interface MissingProps {
  shooter: Shooter;
  words: ReturnType<typeof getTargetWords>;
  onMissed: () => void;
  onLater: () => void;
  onSkip: () => void;
  onFix: () => void;
}

/** Quem ficou sem série: não veio, atira depois, falta lançar ou não atirou */
function Missing({ shooter, words, onMissed, onLater, onSkip, onFix }: MissingProps) {
  const missing = getMissingRounds(shooter);
  // O aviso da próxima pessoa sobe para este lugar: o segundo toque não é para ela
  const answer = (action: () => void) => () => { ignoreSecondTap(); action(); };
  const hasSeries = missing.length < shooter.series.length;
  const numbers = missing.length === 1 ? t`a ${words.round.one} ${missing[0]}` : t`as ${words.round.many} ${missing.slice(0, -1).join(', ')} e ${missing.at(-1)}`;
  return (
    <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-amber-950">
      <p>{hasSeries ? <>{rich`Falta${missing.length > 1 ? bit`m` : bit``} ${numbers} de ${<strong>{shooter.name}</strong>}.`}</> : <>{rich`${<strong>{shooter.name}</strong>} não ${words.did}.`}</>}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-12 bg-white px-2" onClick={answer(hasSeries ? onFix : onMissed)}>{hasSeries ? t('Lançar') : tSaved(MISSED)}</Button>
        <Button variant="outline" className="h-12 bg-white px-2" onClick={answer(hasSeries ? onSkip : onLater)}>{hasSeries ? t`Não ${words.did}` : words.later}</Button>
      </div>
    </div>
  );
}
