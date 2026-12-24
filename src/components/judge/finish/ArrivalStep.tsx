import { type ReactNode, useState } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList, NumberChoice } from '@/components/ui/choice-list';
import { getInitials } from '@/components/venue/Bib';
import { type FinishBib, FinishFunnel } from '@/components/venue/FinishBoard';
import { useWakeLock } from '@/hooks/useWakeLock';
import {
  type Arrival, arrive, arriveTogether, checkRacer, depart, dropArrival, findArrival, type FinishDraft, getLockTime, getStartAt, getWaiting, giveOwner,
  hasArrived, joinFirstStart, keepNumber, listTurns, listWaitingTurns, type Racer, readLine, release, showTime, suggestExtra, undoStart,
} from '@/lib/finish';
import { describeTurn, toSentence } from '@/lib/planText';
import { type Instant, roundTime } from '@/lib/race';
import { cn } from '@/lib/utils';
import { InstantButton } from '../InstantButton';
import { MeasureKeypad } from '../MeasureKeypad';
import { PersonPicker } from '../PersonPicker';
import { useCountdown } from './FinishClock';
import { describeStart, labelRacer, nameRacer } from './finishText';
import type { Finish } from './useFinish';
import { bit, t } from '@/i18n/t';

export type ArrivalQuestion =
  | { kind: 'bib' | 'together' | 'extra' | 'find' | 'wave'; id: number }
  | { kind: 'several'; keys: string[] }
  | { kind: 'again'; key: string }
  | { kind: 'waiting' | 'undo' };

interface Undo {
  /** "037", "a onda 2" */
  label: string;
  /** Sobre a chegada como ela está agora: o que veio depois continua */
  apply: (draft: FinishDraft) => FinishDraft;
  /** Antes de desfazer uma largada, perguntar */
  isStart?: boolean;
}

/** Quantos tempos sem número cabem no funil, ao lado da última chegada */
const FUNNEL_LIMIT = 3;
const START_REST_MS = 2000;
const LINE_TONES = {
  idle: 'bg-muted text-foreground', ask: 'bg-[#FFD79A] text-[#201400]', ok: 'bg-primary text-primary-foreground', warn: 'bg-amber-100 text-amber-950 ring-2 ring-inset ring-amber-500',
};
const readInstant = (): Instant => ({ mono: performance.now(), wall: Date.now() });

/** Com gente chegando, a tela não pode apagar */
function KeepAwake() {
  useWakeLock();
  return null;
}

interface ArrivalStepProps {
  finish: Finish;
  question: ArrivalQuestion | null;
  onQuestion: (question: ArrivalQuestion | null) => void;
}

/** O CHEGOU só guarda a hora. O número vem depois, e vai para o tempo mais antigo que espera. */
export function ArrivalStep({ finish, question, onQuestion }: ArrivalStepProps) {
  const { draft, change, racers, races, raceNames, venue, text, isTeam, decimals, isOneByOne, usesNames } = finish;
  const [digits, setDigits] = useState('');
  const [targetId, setTargetId] = useState<number | null>(null);
  const [history, setHistory] = useState<Undo[]>([]);
  const lastStart = draft.starts.at(-1)!.at;
  /** O segundo toque de um toque duplo largaria também a onda seguinte */
  const rest = useCountdown(finish.readNow, lastStart + START_REST_MS);
  const lock = useCountdown(finish.readNow, (isOneByOne ? lastStart : 0) + getLockTime(finish.modality.nome, isOneByOne));

  const waiting = getWaiting(draft);
  const target = waiting.find(({ id }) => id === targetId) ?? waiting[0];
  const line = readLine(draft, racers, digits, target, finish.readNow());
  const turn = listWaitingTurns(draft, racers)[0];
  const getRacer = (key?: string) => racers.find(racer => racer.key === key);
  const isDone = racers.every(racer => racer.isOut || hasArrived(draft, racer) || draft.absent.includes(racer.key));

  const format = (ms: number) => showTime(roundTime(Math.max(0, ms), decimals), decimals);
  const showRaw = ({ at }: Arrival) => format(at - finish.getTurnStart(at));
  const showArrival = (arrival: Arrival) => {
    const racer = getRacer(arrival.owner);
    return (racer && finish.showResult(racer)) ?? showRaw(arrival);
  };
  const describeRacer = (racer: Racer) => [races.length > 1 && raceNames.get(racer.raceId)!.name, finish.getEntrant(racer).branchName].filter(Boolean).join(', ');

  const reset = () => { setDigits(''); setTargetId(null); onQuestion(null); };
  const remember = (undo: Undo) => setHistory(current => [...current, undo]);
  const give = (racer: Racer, arrival: Arrival | undefined, at: Instant) => {
    const check = checkRacer(draft, racer, arrival, finish.readNow(at));
    if (check.kind === 'arrived') return onQuestion({ kind: 'again', key: racer.key });
    const id = arrival?.id ?? draft.count + 1;
    const { waves } = draft;
    change(current => {
      const started = check.kind !== 'early' ? current
        : check.wave === null ? joinFirstStart(current, racer)
        : { ...current, waves: { ...current.waves, [racer.key]: check.wave } };
      return giveOwner(arrival ? started : arrive(started, finish.readNow(at)), id, racer.key, Date.now());
    });
    // Sem o número, o tempo continua: quem cruzou, cruzou
    remember({ label: labelRacer(racer), apply: current => ({ ...release(current, id), waves }) });
    reset();
  };
  const drop = (id: number) => {
    const before = draft;
    change(current => dropArrival(current, id));
    remember({ label: t('o toque'), apply: current => ({ ...current, arrivals: [...before.arrivals, ...current.arrivals.filter(arrival => arrival.id > before.count)] }) });
    reset();
  };
  const guard = (at: Instant) => {
    const id = target?.id ?? draft.count + 1;
    change(current => keepNumber(target ? current : arrive(current, finish.readNow(at)), id, digits));
    remember({ label: digits, apply: current => release(current, id) });
    reset();
  };
  const undo = () => {
    const last = history.at(-1);
    change(last ? last.apply : undoStart);
    setHistory(history.slice(0, -1));
    reset();
  };

  const getLine = (): { tone: keyof typeof LINE_TONES; title: string; time?: string; hint?: string; onConfirm?: (at: Instant) => void } => {
    switch (line.kind) {
      case 'whose':
        return usesNames
          ? { tone: 'ask', title: t('De quem é? Toque no nome'), time: showRaw(line.arrival) }
          : { tone: 'ask', title: t('É de quem?'), time: showRaw(line.arrival), hint: t('Sem número: achar pelo nome'), onConfirm: () => onQuestion({ kind: 'find', id: line.arrival.id }) };
      case 'ready':
        return line.arrival
          ? { tone: 'ok', title: t`OK, ${nameRacer(line.racer)}`, time: format(line.arrival.at - getStartAt(draft, line.racer)!), hint: describeRacer(line.racer), onConfirm: at => give(line.racer, line.arrival, at) }
          : { tone: 'ok', title: nameRacer(line.racer), time: t('chegou'), hint: t('Toque quando cruzar a linha'), onConfirm: at => give(line.racer, undefined, at) };
      case 'several': return { tone: 'warn', title: t`Mais de uma pessoa com o ${digits}`, hint: t('Escolher qual é'), onConfirm: () => onQuestion({ kind: 'several', keys: line.racers.map(({ key }) => key) }) };
      case 'arrived': return { tone: 'warn', title: t`O ${line.racer.number} já chegou`, time: line.arrival ? showArrival(line.arrival) : line.racer.saved, hint: t('Corrigir'), onConfirm: () => onQuestion({ kind: 'again', key: line.racer.key }) };
      case 'early': return {
        tone: 'warn', title: nameRacer(line.racer), onConfirm: at => give(line.racer, target, at),
        hint: line.wave === null ? t('É de uma prova que não largou. Largou junto?')
          : t`${line.racer.wave === null ? bit`Está sem ${text.turn.one}` : bit`É da ${describeTurn(text, line.racer.wave)}`}. Saiu com a ${line.wave}?`,
      };
      case 'unknown': return !finish.isReady ? { tone: 'idle', title: t('Carregando os nomes...'), hint: t('O CHEGOU continua valendo') } : { tone: 'warn', title: t`Ninguém com o ${digits}`, hint: t('Guardar assim e ver depois'), onConfirm: guard };
      case 'typing': return { tone: 'idle', title: `${digits}...` };
      default: return !finish.isStored ? { tone: 'warn', title: t('Não feche esta página'), hint: t('Este celular não deixa guardar a chegada') }
        : isDone ? { tone: 'idle', title: t('Todos chegaram'), hint: t('Toque em Terminar') }
        : draft.arrivals.length === 0 ? { tone: 'idle', title: t('O relógio não para'), hint: t('Pode apagar a tela até alguém chegar') }
        : { tone: 'idle', title: usesNames ? t('Toque no nome quando passar') : t('Toque em CHEGOU quando passar') };
    }
  };
  const shown = getLine();

  const lastDone = draft.arrivals.filter(({ owner, number }) => owner || number).at(-1);
  // O alvo nunca fica escondido no "+5"
  const room = waiting.length > FUNNEL_LIMIT ? FUNNEL_LIMIT - 1 : FUNNEL_LIMIT;
  const first = waiting.slice(0, room);
  const inFunnel = !target || first.includes(target) ? first : [...first.slice(0, -1), target];
  const toBib = (arrival: Arrival): FinishBib => {
    const racer = getRacer(arrival.owner);
    const number = racer ? racer.number ?? getInitials(racer.name) : arrival.number ?? '?';
    const time = showArrival(arrival);
    const isTarget = arrival === target;
    return {
      id: arrival.id, number, time, tone: isTarget ? 'target' : racer || arrival.number ? 'done' : 'waiting',
      label: racer ? `${nameRacer(racer)}, ${time}` : arrival.number ? t`Número ${arrival.number}, ${time}` : t`Sem número, ${time}`,
      onPick: () => isTarget || racer || arrival.number ? onQuestion({ kind: 'bib', id: arrival.id }) : setTargetId(arrival.id),
    };
  };
  const bibs = [...(lastDone ? [lastDone] : []), ...inFunnel].map(toBib);
  const lastUndo = history.at(-1);
  const canUndo = !!lastUndo || draft.arrivals.length === 0;

  return (
    <>
      {draft.arrivals.length > 0 && <KeepAwake />}
      <div className={cn('finish-middle', question && 'is-asking')}>
        <FinishFunnel venue={venue} bibs={bibs} rest={waiting.length > inFunnel.length ? { count: waiting.length - inFunnel.length, onPick: () => onQuestion({ kind: 'waiting' }) } : undefined}>
          {canUndo && (
            <button type="button" className="finish-undo" onClick={() => lastUndo && !lastUndo.isStart ? undo() : onQuestion({ kind: 'undo' })}>
              <span><Undo2 aria-hidden className="h-4 w-4 shrink-0" />{t('Desfazer')}</span>
              <b>{lastUndo?.label ?? t('a largada')}</b>
            </button>
          )}
        </FinishFunnel>
        <InstantButton
          aria-disabled={!shown.onConfirm}
          onTouch={at => shown.onConfirm?.(at)}
          className={cn('flex h-14 flex-col justify-center gap-1 rounded-lg px-3 text-left font-sans text-lg normal-case tracking-normal', LINE_TONES[shown.tone])}
        >
          <span aria-live="polite" className="flex w-full gap-2 leading-tight"><span className="truncate">{shown.title}</span>{shown.time && <span className="ml-auto shrink-0 tabular-nums">{shown.time}</span>}</span>
          {shown.hint && <span className="w-full truncate text-sm font-medium leading-tight">{shown.hint}</span>}
        </InstantButton>
        {usesNames
          ? <NameGrid finish={finish} showArrival={showArrival} onPick={(racer, at) => give(racer, target, at)} />
          : (
            // Depois de uma pergunta, um algarismo perdido seria outra pessoa: 57 viraria 7
            <div data-instant={draft.arrivals.length > 0 ? '' : undefined}>
              <MeasureKeypad
                digits={digits}
                onChange={value => {
                  setDigits(value);
                  // Pode ter sido confirmado agora há pouco, com a prova andando
                  if (value && readLine(draft, racers, value, target, 0).kind === 'unknown') finish.refreshPeople();
                }}
                onEnter={() => shown.onConfirm?.(readInstant())}
                isPaused={question !== null}
              />
            </div>
          )}
        {question && (
          <div className="finish-question">
            <Question finish={finish} question={question} target={target} getRacer={getRacer} describeRacer={describeRacer} showArrival={showArrival} showRaw={showRaw}
              onQuestion={onQuestion} onReset={reset} onGive={give} onDrop={drop} onUndo={undo} onTarget={setTargetId} remember={remember} />
          </div>
        )}
      </div>

      {/* Depois da última, a faixa fica: sem ela o CHEGOU cresceria embaixo do dedo */}
      {!turn && listTurns(draft, racers).length > 1 && (
        <p className="flex h-12 shrink-0 items-center justify-center rounded-xl bg-muted text-sm font-medium">{t('Todas as largadas já saíram')}</p>
      )}
      {turn && (
        <InstantButton
          aria-disabled={rest > 0}
          onTouch={at => {
            if (rest > 0) return;
            change(current => depart(current, turn, finish.readNow(at)));
            remember({ label: turn.wave === null ? t('a largada') : t`a ${describeTurn(text, turn.wave)}`, apply: undoStart, isStart: true });
          }}
          className={cn('h-12 shrink-0 bg-primary px-3 text-xl normal-case tracking-normal text-primary-foreground active:brightness-90', rest > 0 && 'opacity-50')}
        >
          <span className="line-clamp-2 leading-[1.05] [text-wrap:balance]">
            {t`LARGOU ${describeStart(turn, { isTeam, text, raceName: races.length > 1 && draft.apart.includes(turn.racers[0].raceId) ? raceNames.get(turn.racers[0].raceId)!.name : undefined })}`}
          </span>
        </InstantButton>
      )}
      <InstantButton
        data-instant
        // No computador, o espaço é o CHEGOU. Sem isto o foco abriria no botão de fechar.
        autoFocus
        aria-disabled={lock > 0}
        onTouch={at => {
          if (lock > 0) return;
          change(current => arrive(current, finish.readNow(at)));
          navigator.vibrate?.(30);
        }}
        className={cn('min-h-16 flex-1 bg-olimpics-orange-primary text-6xl text-[#201400] active:brightness-90', lock > 0 && 'opacity-50')}
      >
        {t('Chegou')}
        {lock > 0 && <span className="mt-1 block text-base normal-case tracking-normal">{t`libera em ${showTime(Math.ceil(lock / 1000) * 1000)}`}</span>}
      </InstantButton>
    </>
  );
}

interface NameGridProps {
  finish: Finish;
  showArrival: (arrival: Arrival) => string;
  onPick: (racer: Racer, at: Instant) => void;
}

function NameGrid({ finish: { draft, racers, isInstant }, showArrival, onPick }: NameGridProps) {
  return (
    <div role="group" aria-label={t('Quem chegou')} className="finish-names">
      {racers.map(racer => {
        const arrival = findArrival(draft, racer.key);
        const time = arrival ? showArrival(arrival) : racer.saved;
        const content = <><span className="line-clamp-2 min-w-0 break-words">{nameRacer(racer)}</span>{time && <span className="ml-auto shrink-0 tabular-nums">{time}</span>}</>;
        const style = cn(
          'flex h-12 [@media(max-height:600px)]:h-11 min-w-0 items-center gap-1.5 rounded-lg border-2 px-2 text-left font-sans text-base font-semibold normal-case leading-[1.15] tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          time ? 'border-olimpics-green-deep bg-olimpics-green-deep text-white' : 'border-input bg-white active:bg-primary/15',
        );
        return isInstant
          ? <InstantButton key={racer.key} className={style} onTouch={at => onPick(racer, at)}>{content}</InstantButton>
          : <button key={racer.key} type="button" className={style} onClick={() => onPick(racer, readInstant())}>{content}</button>;
      })}
    </div>
  );
}

interface QuestionProps {
  finish: Finish;
  question: ArrivalQuestion;
  target?: Arrival;
  getRacer: (key?: string) => Racer | undefined;
  describeRacer: (racer: Racer) => string;
  showArrival: (arrival: Arrival) => string;
  showRaw: (arrival: Arrival) => string;
  onQuestion: (question: ArrivalQuestion | null) => void;
  onReset: () => void;
  onGive: (racer: Racer, arrival: Arrival | undefined, at: Instant) => void;
  onDrop: (id: number) => void;
  onUndo: () => void;
  onTarget: (id: number) => void;
  remember: (undo: Undo) => void;
}

/** Uma pergunta por vez, no lugar do teclado. O CHEGOU continua embaixo, valendo. */
function Question({ finish, question, target, getRacer, describeRacer, showArrival, showRaw, onQuestion, onReset, onGive, onDrop, onUndo, onTarget, remember }: QuestionProps) {
  const { draft, change, racers, text, decimals } = finish;
  const arrival = 'id' in question ? draft.arrivals.find(({ id }) => id === question.id) : undefined;
  const owner = getRacer(arrival?.owner);
  const describe = (current: Arrival) => {
    const racer = getRacer(current.owner);
    return t`${showArrival(current)}, ${racer ? nameRacer(racer) : current.number ? bit`número ${current.number}` : bit`sem número`}`;
  };
  const pickExtra = (id: number) => {
    const { batch } = draft.arrivals.find(current => current.id === id)!;
    if (draft.arrivals.filter(current => current.batch === batch).length === 1) onDrop(id);
    else onQuestion({ kind: 'extra', id });
  };

  const getContent = (): { title: string; body: ReactNode } => {
    if (question.kind === 'undo') {
      const isFirst = draft.starts.length === 1;
      return {
        title: isFirst ? t('Desfazer a largada?') : t('Desfazer esta largada?'),
        body: (
          <div className="space-y-3">
            <p>{isFirst ? t('O relógio volta para o zero, e você larga de novo.') : t('Ela volta a esperar. As chegadas continuam.')}</p>
            <Button variant="destructive" size="lg" className="w-full text-base" onClick={onUndo}>{t('Desfazer a largada')}</Button>
          </div>
        ),
      };
    }
    if (question.kind === 'waiting') {
      return {
        title: t('Qual tempo ganha o próximo número?'),
        body: <ChoiceList label={t('Tempos sem número')} value={target ? String(target.id) : null} choices={getWaiting(draft).map(current => ({ value: String(current.id), label: showRaw(current) }))} onPick={id => { onTarget(Number(id)); onQuestion(null); }} />,
      };
    }
    if (question.kind === 'several') {
      return {
        title: t('Quem chegou?'),
        body: <ChoiceList label={t('Pessoas')} value={null} choices={question.keys.flatMap(key => { const racer = getRacer(key); return racer ? [{ value: key, label: nameRacer(racer), hint: describeRacer(racer) }] : []; })} onPick={key => onGive(getRacer(key)!, target, readInstant())} />,
      };
    }
    if (question.kind === 'again') {
      const racer = getRacer(question.key)!;
      const current = findArrival(draft, racer.key);
      const time = current ? showArrival(current) : racer.saved;
      const choices: Choice<'keep' | 'swap' | 'free'>[] = [
        { value: 'keep', label: t`Fica o de antes: ${time}`, hint: target ? t('O tempo novo é de outra pessoa') : undefined },
        ...(target ? [{ value: 'swap' as const, label: t`Vale o novo: ${showRaw(target)}`, hint: current && t('O de antes volta a esperar um número') }] : []),
        ...(current ? [{ value: 'free' as const, label: t('O de antes não é dele'), hint: t('Volta a esperar um número') }] : []),
      ];
      return {
        title: t`${nameRacer(racer)} já chegou`,
        body: (
          <ChoiceList label={t('O que vale')} choices={choices} value={null} onPick={choice => {
            const before = draft;
            if (choice !== 'keep') {
              change(now => {
                const freed = current ? release(now, current.id) : now;
                return choice === 'swap' ? giveOwner(freed, target!.id, racer.key, Date.now()) : freed;
              });
              remember({ label: labelRacer(racer), apply: now => ({ ...now, arrivals: [...before.arrivals, ...now.arrivals.filter(({ id }) => id > before.count)] }) });
            }
            onReset();
          }} />
        ),
      };
    }
    if (!arrival) return { title: t('Este toque já saiu'), body: null };
    if (question.kind === 'find') {
      return {
        title: t`${showRaw(arrival)} é de quem?`,
        body: (
          <PersonPicker
            people={racers.filter(racer => !hasArrived(draft, racer)).map(racer => ({ id: racer.key, label: nameRacer(racer), hint: describeRacer(racer), number: racer.number }))}
            onPick={key => onGive(getRacer(key)!, arrival, readInstant())}
          />
        ),
      };
    }
    if (question.kind === 'together') {
      return {
        title: t('Mais quantas no mesmo instante?'),
        body: <NumberChoice label={t('Quantas pessoas')} numbers={[1, 2, 3, 4, 5, 6, 7, 8, 9]} value={0} onPick={extra => {
          const from = draft.count;
          change(current => arriveTogether(current, arrival.id, extra));
          remember({ label: t`mais ${extra}`, apply: current => ({ ...current, arrivals: current.arrivals.filter(({ id }) => id <= from || id > from + extra) }) });
          onReset();
        }} />,
      };
    }
    if (question.kind === 'extra') {
      return {
        title: t('Qual foi o toque a mais?'),
        body: <ChoiceList label={t('Toques')} value={null} choices={suggestExtra(draft, arrival.id).map(({ arrival: current, gap }) => ({
          value: String(current.id), label: describe(current), hint: gap === null ? t('O primeiro') : t`${(gap / 1000).toFixed(1).replace('.', ',')} s depois do anterior`,
        }))} onPick={id => onDrop(Number(id))} />,
      };
    }
    if (question.kind === 'wave' && owner) {
      const started = draft.starts.flatMap(({ groups, at }) => groups.filter(group => group.startsWith(`${owner.raceId}:`)).map(group => ({ wave: Number(group.split(':')[1]), at })));
      return {
        title: t`Com qual ${text.turn.one} ${owner.name} largou?`,
        body: <ChoiceList label={t('Largadas')} value={String(owner.wave)} choices={started.filter(({ at }) => at < arrival.at).map(({ wave, at }) => ({
          value: String(wave), label: toSentence(describeTurn(text, wave)), hint: t`O tempo fica ${showTime(roundTime(arrival.at - at, decimals), decimals)}`,
        }))} onPick={wave => {
          const { waves } = draft;
          change(current => giveOwner({ ...current, waves: { ...current.waves, [owner.key]: Number(wave) } }, arrival.id, owner.key, Date.now()));
          remember({ label: t`a ${text.turn.one}`, apply: current => giveOwner({ ...current, waves }, arrival.id, owner.key, Date.now()) });
          onReset();
        }} />,
      };
    }
    const choices: Choice<'find' | 'free' | 'together' | 'wave' | 'extra'>[] = [
      ...(owner || arrival.number ? [{ value: 'free' as const, label: t('Trocar o número'), hint: t('O tempo fica e espera outro número') }] : [{ value: 'find' as const, label: t('Achar pelo nome') }]),
      { value: 'together', label: t('Chegou mais gente no mesmo tempo') },
      ...(owner && owner.wave !== null && draft.starts.length > 1 ? [{ value: 'wave' as const, label: t`Largou em outra ${text.turn.one}` }] : []),
      { value: 'extra', label: t('Foi toque a mais') },
    ];
    return {
      title: describe(arrival),
      body: <ChoiceList label={t('Opções')} choices={choices} value={null} onPick={choice => {
        if (choice === 'extra') return pickExtra(arrival.id);
        if (choice !== 'free') return onQuestion({ kind: choice, id: arrival.id });
        const given = arrival;
        change(current => release(current, arrival.id));
        remember({ label: owner ? labelRacer(owner) : arrival.number!, apply: current => ({ ...current, arrivals: current.arrivals.map(item => item.id === given.id ? given : item) }) });
        onReset();
        onTarget(arrival.id);
      }} />,
    };
  };
  const { title, body } = getContent();
  return (
    <div className="space-y-3 pb-1">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="h-12 w-12 shrink-0" aria-label={t('Voltar')} onClick={() => onQuestion(null)}><ArrowLeft className="h-6 w-6" /></Button>
        <p role="status" className="min-w-0 break-words font-display text-2xl font-bold leading-tight">{title}</p>
      </div>
      <div className="px-0.5">{body}</div>
    </div>
  );
}
