import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import type { PieceData } from '@/components/venue/Piece';
import { useBackButton } from '@/hooks/useBackButton';
import type { Race, RaceResult } from '@/hooks/useRace';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { useWakeLock } from '@/hooks/useWakeLock';
import { listLanes } from '@/lib/heats';
import { shortenName } from '@/lib/names';
import { countEntrants, toSentence } from '@/lib/planText';
import {
  addArrival, addTap, close, closeSingle, depart, dropTap, getDrift, getElapsed, getMark, getMissing, getPending, getStep, getTimed, getValidTaps,
  type HeatDraft, type Instant, isWaitingNames, keepOnly, type Mark, MAX_DRIFT, type RacePerson, reopen, restart, resume, setLane, setMark, swapLanes,
  swapMarks, undo,
} from '@/lib/race';
import { MISSED, SITUATION_KEY } from '@/lib/scoring';
import { InstantButton } from '../InstantButton';
import { LauncherShell, SCROLL_AREA } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { WhoRan } from '../WhoRan';
import { describeUnmade } from './describeUnmade';
import { HeatBoard } from './HeatBoard';
import { HeatSaved } from './HeatSaved';
import { ArrivedButton, LOCK_MS, RaceClock } from './RaceClock';
import { TapList, type TapRow } from './TapList';
import { TimeEntry } from './TimeEntry';
import { bit, rich, t, tSaved } from '@/i18n/t';

/** Uma pergunta por cima da tela do passo. Responder ou voltar fecha. */
type Question =
  | { kind: 'person' | 'reason' | 'time' | 'owner' | 'outsider' | 'move' | 'untimed' | 'ran'; id: string }
  | { kind: 'lane'; lane: number }
  | { kind: 'single'; ms: number }
  | { kind: 'extra' | 'arrival' | 'other' | 'heat' };

/** A última resposta de "De quem é este tempo?" */
const OUTSIDER = 'outsider';

/** Três respostas lado a lado, em até duas linhas */
const THIRD_BUTTON = 'h-auto min-h-14 whitespace-normal px-1 text-base leading-tight max-[300px]:text-sm';

interface Screen {
  /** Um para cada tela: ver a guarda de toque em `LauncherShell` */
  key: string;
  title: ReactNode;
  /** Em cima do título. Sem ela, qual é a prova e a bateria. */
  line?: ReactNode;
  hint?: string;
  body: ReactNode;
}

interface HeatLauncherProps {
  race: Race;
  heat: number;
  draft: HeatDraft;
  /** Recebe a bateria como está agora. Nulo apaga. */
  change: (update: (draft: HeatDraft) => HeatDraft | null) => void;
  /** Falso quando o aparelho não deixa guardar */
  isStored: boolean;
  /** A raia que este juiz marca. Nula: todas. */
  lane: number | null;
  /** Ninguém largou ainda nesta prova: vale dizer quando apertar */
  isFirst: boolean;
  /** Para onde os tempos podem ir, se o juiz abriu a bateria errada */
  otherHeats: number[];
  nextHeat: number | null;
  onChangeHeat: (heat: number) => void;
  onNext: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

/** Cronometrar uma bateria: largar, contar as chegadas, dizer quem chegou, conferir e enviar */
export function HeatLauncher({ race, heat, draft, change, isStored, lane, isFirst, otherHeats, nextHeat, onChangeHeat, onNext, onConfirm, onClose }: HeatLauncherProps) {
  useWakeLock();
  const queue = useScoreQueue();
  const [isNaming, setIsNaming] = useState(() => isWaitingNames(draft));
  const [question, setQuestion] = useState<Question | null>(null);
  /** As equipes que ainda não têm onde guardar o tempo. Nulo antes de enviar. */
  const [sent, setSent] = useState<string[] | null>(null);

  // O rascunho só sai do aparelho quando a fila já guardou os tempos nele, ou já os enviou
  const isSafe = queue.isStored || queue.waiting.every(({ modalityId }) => modalityId !== race.modality.id);
  useEffect(() => {
    if (sent && isSafe) change(current => sent.length > 0 ? keepOnly(current, sent) : null);
  }, [sent, isSafe, change]);

  const { people, ran = {} } = draft;
  const isSingle = lane !== null;
  const heatName = race.describeHeat(heat);
  const taps = getValidTaps(draft);
  const timed = getTimed(draft);
  const pending = getPending(draft);
  const missing = getMissing(draft);
  const step = getStep(draft);
  /** Quem desta bateria já foi, quando a equipe sem atletas ficou esperando */
  const sentBefore = race.runners.flatMap(({ id, lane: own, heat: other, score }) => {
    const mark = other === heat && score && !people.some(person => person.id === id) && race.readMark(score);
    return mark ? [{ id, lane: own, mark }] : [];
  });
  const places = [...people.map(({ id }) => ({ id, mark: getMark(draft, id) })), ...sentBefore]
    .flatMap(({ id, mark }) => mark && 'ms' in mark ? [{ id, ms: mark.ms }] : [])
    .sort((a, b) => a.ms - b.ms);
  const back = () => setQuestion(null);
  const answer = (update: (draft: HeatDraft) => HeatDraft) => { change(update); back(); };
  /** Dois nomes iguais, ou parecidos: a raia diz quem é */
  const describeLane = (id: string, ...others: (string | false | undefined)[]) => {
    const own = people.find(person => person.id === id)?.lane;
    return toSentence([own && t`raia ${own}`, ...others].filter(Boolean).join(', '));
  };
  /** Sem o "s", como em um placar */
  const showTime = (ms: number) => race.describeMark({ ms }).replace(' s', '');

  const arrive = (at: Instant) => {
    const ms = getElapsed(draft.start!, at, draft.hasLeft);
    if (ms < LOCK_MS) return;
    change(current => addTap(current, ms));
    navigator.vibrate?.(40);
  };
  const timer = { start: draft.start, hasLeft: draft.hasLeft, onArrive: arrive };
  const clock = step === 'running' && <ArrivedButton {...timer} />;
  const backButton = (onClick = back) => <Button variant="outline" className="h-14 shrink-0 text-base" onClick={onClick}>{t('Voltar')}</Button>;

  /** "11,9" e a ordem de chegada na bateria, ou o motivo */
  const showMark = (id: string, mark: Mark): PieceData => 'situation' in mark
    ? { tone: 'muted', detail: tSaved(mark.situation) }
    : { result: race.describeMark(mark).replace(' s', ''), detail: isSingle ? undefined : t`${places.findIndex(place => place.id === id) + 1}º a chegar` };
  const drawBoard = (getPiece: (person: RacePerson) => PieceData, onPickFree?: (lane: number) => void) => (
    <BoardArea draft={draft}>
      <HeatBoard
        race={race}
        label={toSentence(heatName)}
        people={[...people, ...sentBefore]}
        lane={lane}
        isRacing={step !== 'ready'}
        getPiece={person => { const before = sentBefore.find(({ id }) => id === person.id); return before ? showMark(before.id, before.mark) : getPiece(person); }}
        onPickFree={onPickFree}
      />
    </BoardArea>
  );
  const choose = (key: string, title: ReactNode, choices: Choice<string>[], onPick: (value: string) => void, footer: ReactNode = backButton()): Screen => ({
    key, title,
    body: (
      <>
        <div className={SCROLL_AREA}><ChoiceList label={String(key)} choices={choices} value={null} onPick={onPick} /></div>
        {footer}
        {clock}
      </>
    ),
  });
  const search = (key: string, title: ReactNode, without: string[], onPick: (id: string) => void): Screen => ({
    key, title,
    body: (
      <>
        <div className={SCROLL_AREA}><PersonPicker people={race.listPeople(without)} onPick={onPick} /></div>
        {backButton()}
        {clock}
      </>
    ),
  });
  const listTaps = (key: string, title: string, hint: string, rows: TapRow[]): Screen => ({
    key, title, hint,
    body: (
      <>
        <TapList label={title} rows={rows} />
        <p className="shrink-0 text-sm">{t('Na dúvida, pergunte a quem viu. Os tempos ficam guardados.')}</p>
        {backButton()}
        {clock}
      </>
    ),
  });
  const getGap = (index: number) => {
    if (index === 0 || taps[index] === undefined) return undefined;
    const [before, now] = [taps[index - 1], taps[index]].map(ms => race.describeMark({ ms }));
    return before === now ? t('no mesmo tempo') : t`${race.describeGap(taps[index - 1], taps[index])} depois`;
  };

  const askReason = (id: string, footer?: ReactNode) => choose(`motivo:${id}`, t`O que houve com ${race.getCall(id)}?`, [
    ...race.situations, { value: 'time', label: t('Digitar o tempo') },
  ], value => value === 'time' ? setQuestion({ kind: 'time', id }) : answer(current => setMark(current, id, { situation: value })), footer);

  const askRan = (id: string, onBack = back): Screen => ({
    key: `correu:${id}`, title: t`Quem competiu pela ${race.getName(id)}?`,
    body: (
      <WhoRan
        key={id}
        members={race.getEntrant(id)?.members ?? []}
        size={race.teamSize}
        ran={ran[id] ?? race.getRan(id, heat) ?? []}
        onSave={ids => answer(current => ({ ...current, ran: { ...current.ran, [id]: ids } }))}
        onBack={onBack}
      />
    ),
  });

  /** Quem o juiz disse vale mais que a ordem da organização */
  const describeRan = (id: string) => ran[id]
    ? race.getEntrant(id)?.members?.filter(({ athleteId }) => ran[id].includes(athleteId)).map(({ name }) => shortenName(name, 0)).join(', ')
    : race.describeTeam(id);

  const nameArrival = (id: string) => {
    if (pending > 0) answer(current => addArrival(current, id));
    else setQuestion({ kind: 'untimed', id });
  };

  const getQuestion = (asked: Question): Screen => {
    switch (asked.kind) {
      case 'person': return askPerson(asked.id);
      case 'reason': return askReason(asked.id);
      case 'ran': return askRan(asked.id);
      case 'time': return {
        key: `tempo:${asked.id}`, title: t`Tempo de ${race.getCall(asked.id)}`,
        body: (
          <>
            <TimeEntry
              name={race.getCall(asked.id)}
              decimals={race.decimals}
              others={people.flatMap(({ id }) => { const mark = id !== asked.id && getMark(draft, id); return mark && 'ms' in mark ? [mark.ms] : []; })}
              onSave={mark => answer(current => setMark(current, asked.id, mark))}
            />
            {backButton()}
          </>
        ),
      };
      case 'owner': return choose('dono', t`De quem é este tempo? ${race.describeMark(getMark(draft, asked.id)!)}`, [
        ...people.filter(({ id }) => id !== asked.id).map(({ id }) => {
          const mark = getMark(draft, id);
          return { value: id, label: race.getName(id), hint: describeLane(id, mark && t`troca com ${race.describeMark(mark)}`) };
        }),
        { value: OUTSIDER, label: t('De quem não era desta bateria') },
      ], id => id === OUTSIDER ? setQuestion({ kind: 'outsider', id: asked.id }) : answer(current => swapMarks(current, asked.id, id)));
      case 'outsider': return search('de-fora', t`De quem é este tempo? ${race.describeMark(getMark(draft, asked.id)!)}`, people.map(({ id }) => id),
        id => answer(current => swapMarks(current, asked.id, id)));
      case 'move': return choose('raia', t`Para qual raia vai ${race.getCall(asked.id)}?`, listLanes(race.size)
        .filter(number => number !== people.find(({ id }) => id === asked.id)?.lane)
        .map(number => {
          const other = people.find(person => person.lane === number);
          return { value: String(number), label: t`Raia ${number}`, hint: other ? t`Troca com ${race.getName(other.id)}` : t('Livre') };
        }), number => answer(current => swapLanes(current, asked.id, Number(number))));
      case 'lane': return search('quem', t`Quem está na raia ${asked.lane}?`, people.map(({ id }) => id),
        id => answer(current => setLane(current, asked.lane, id)));
      case 'single': return search('quem', t`Quem estava na raia ${lane}?`, [], id => answer(current => closeSingle(setLane(current, lane, id), id, asked.ms)));
      case 'other': return search('outra', pending > 0 ? namingTitle : t('Quem chegou sem toque?'), timed, nameArrival);
      case 'extra': return listTaps('a-mais', t('Um toque foi a mais. Qual?'), t`Procure dois tempos quase iguais de ${race.isTeam ? bit`equipes` : bit`pessoas`} que não chegaram juntas.`, taps.map((ms, index) => ({
        key: String(ms), name: timed[index] ? race.getName(timed[index]) : t('Sem nome ainda'), hint: describeLane(timed[index], getGap(index)), time: showTime(ms),
        onPick: () => answer(current => dropTap(current, ms)),
      })));
      case 'untimed': return listTaps('sem-toque', t('Quem ficou sem toque?'), t`Procure duas ${race.isTeam ? bit`equipes` : bit`pessoas`} que chegaram juntas.`, [...timed, asked.id].map((id, index) => ({
        key: id, name: race.getName(id), hint: describeLane(id, getGap(index) ?? (index === timed.length && t('você tocou agora'))), time: taps[index] === undefined ? '' : showTime(taps[index]),
        onPick: () => answer(current => addArrival(current, asked.id, id)),
      })));
      case 'arrival': return listTaps('chegada', t('Qual foi a chegada?'), t('Os outros toques não vão contar.'), taps.map((ms, index) => ({
        key: String(ms), name: t`Toque ${index + 1}`, hint: toSentence(getGap(index) ?? ''), time: showTime(ms), onPick: () => finishSingle(ms),
      })));
      case 'heat': return choose('bateria', t('De qual bateria são estes tempos?'), otherHeats.map(number => ({ value: String(number), label: toSentence(race.describeHeat(number)) })),
        number => { back(); onChangeHeat(Number(number)); });
    }
  };

  const finishSingle = (ms: number) => {
    const person = people.find(other => other.lane === lane);
    if (person) answer(current => closeSingle(current, person.id, ms));
    else setQuestion({ kind: 'single', ms });
  };

  /** Tocar em alguém antes da largada, ou em "Está certo?" */
  const askPerson = (id: string): Screen => {
    const place = people.find(person => person.id === id)!;
    const mark = getMark(draft, id);
    const isAbsent = !!mark && 'situation' in mark && mark.situation === MISSED;
    const options: { label: string; hint?: string; onPick: () => void }[] = step === 'ready' ? [
      isAbsent
        ? { label: t('Veio, sim'), onPick: () => answer(current => setMark(current, id, null)) }
        : { label: t('Não veio'), hint: tSaved(MISSED), onPick: () => answer(current => setMark(current, id, { situation: MISSED })) },
      ...(place.lane === null ? [] : [{ label: t`É outra ${race.noun}`, onPick: () => setQuestion({ kind: 'lane', lane: place.lane! }) }]),
      ...(isSingle ? [] : [{ label: place.lane === null ? t('Colocar em uma raia') : t('Trocar de raia'), onPick: () => setQuestion({ kind: 'move', id }) }]),
    ] : [
      { label: mark ? t('Digitar outro tempo') : t('Digitar o tempo'), onPick: () => setQuestion({ kind: 'time', id }) },
      ...(mark && 'ms' in mark ? [{ label: t`Este tempo é de outra ${race.noun}`, onPick: () => setQuestion({ kind: people.length > 1 ? 'owner' : 'outsider', id }) }] : []),
      { label: t('O que houve'), hint: t('Não compareceu, não terminou, ficou sem tempo ou foi desclassificado'), onPick: () => setQuestion({ kind: 'reason', id }) },
    ];
    if (race.getMembers(id).length > race.teamSize) options.push({ label: step === 'ready' ? t('Quem compete') : t('Quem competiu'), onPick: () => setQuestion({ kind: 'ran', id }) });
    return {
      ...choose(`pessoa:${id}`, race.getName(id), options.map(({ label, hint }) => ({ value: label, label, hint })), value => options.find(({ label }) => label === value)!.onPick()),
      line: [place.lane !== null && t`Raia ${place.lane}`, mark && race.describeMark(mark)].filter(Boolean).join(', ') || undefined,
      hint: describeRan(id) || undefined,
    };
  };

  const getReady = (): Screen => ({
    key: 'pronto', title: t('Pronto para largar'),
    hint: isSingle ? t('Pergunte o nome de quem está na raia.') : isFirst ? t('Aperte quando o braço da largada descer.') : undefined,
    body: (
      <>
        {drawBoard(({ id }) => {
          const mark = draft.manual[id];
          return { onPick: () => setQuestion({ kind: 'person', id }), ...(ran[id] && { detail: describeRan(id) }), ...(mark && { tone: 'muted', detail: race.describeMark(mark) }) };
        }, number => setQuestion({ kind: 'lane', lane: number }))}
        {draft.previousStart && <Button variant="outline" className="h-auto min-h-14 shrink-0 whitespace-normal text-base" onClick={() => change(resume)}>{t('Foi engano: voltar ao relógio')}</Button>}
        <InstantButton
          className="min-h-[4.5rem] shrink-0 bg-primary text-5xl text-primary-foreground active:brightness-90 [@media(min-height:620px)]:min-h-24"
          onTouch={at => { setIsNaming(false); change(current => depart(current, at)); }}
        >
          {t('Largou')}
        </InstantButton>
      </>
    ),
  });

  const total = people.filter(({ id }) => !draft.manual[id]).length;
  const alone = isSingle && people.find(other => other.lane === lane);
  const getClock = (): Screen => ({
    key: 'relogio', title: null,
    body: (
      <RaceClock
        {...timer}
        title={isSingle && taps.length > 0 ? t`Tempo tomado: ${showTime(taps.at(-1)!)}`
          : isSingle ? t`Raia ${lane}${alone ? bit`: ${race.getCall(alone.id)}` : bit``}`
          : t`${taps.length === 1 ? bit`Chegou` : bit`Chegaram`} ${taps.length}${total > 0 ? bit` de ${total}` : bit``}`}
        action={taps.length === 0 ? t('Largar de novo') : isSingle ? t('Já chegou') : t('Dizer quem chegou')}
        onAction={() => {
          if (taps.length === 0) change(restart);
          else if (!isSingle) setIsNaming(true);
          else if (taps.length === 1) finishSingle(taps[0]);
          else setQuestion({ kind: 'arrival' });
        }}
      />
    ),
  });

  const namingTitle = pending > 0
    ? <>{rich`Quem chegou em ${timed.length + 1}º? ${<span className="text-primary">{showTime(taps[timed.length])}</span>}`}</>
    : missing.length > 0 ? t`${missing.length === 1 ? bit`Falta` : bit`Faltam`} chegar ${countEntrants(missing.length, race.isTeam)}` : t('Chegou mais alguém?');
  const getNaming = (): Screen => {
    // Sem montagem não há quem mostrar nas raias: a busca já vem aberta
    const showsSearch = pending > 0 && people.every(person => person.lane === null);
    const last = timed.at(-1);
    return {
      key: 'nomes', title: namingTitle,
      line: draft.said.length === 0 && otherHeats.length > 0
        ? <>{toSentence(heatName)}. <button type="button" className="relative font-semibold text-primary underline after:absolute after:-inset-3" onClick={() => setQuestion({ kind: 'heat' })}>{t('Mudar')}</button></>
        : pending === 0 ? t('Passou sem toque? Toque no nome.')
        : showsSearch && last ? t`${timed.length}º: ${race.getName(last)}, ${showTime(taps[timed.length - 1])}` : undefined,
      body: (
        <>
          {showsSearch
            ? <div className={SCROLL_AREA}><PersonPicker key={timed.length} people={race.listPeople(timed)} onPick={id => { ignoreSecondTap(); nameArrival(id); }} /></div>
            : drawBoard(({ id }) => {
              const mark = getMark(draft, id);
              const position = timed.indexOf(id);
              if (mark && 'ms' in mark) return { result: showTime(mark.ms), detail: position === -1 ? undefined : t`${position + 1}º a chegar` };
              if (mark && !draft.manual[id]) return { tone: 'muted', detail: race.describeMark(mark) };
              return { onPick: () => nameArrival(id), badge: pending > 0 ? t`${timed.length + 1}º` : undefined, ...(mark && { tone: 'muted', detail: race.describeMark(mark) }) };
            })}
          <div className="grid shrink-0 grid-cols-3 gap-2">
            <Button variant="outline" className={THIRD_BUTTON} disabled={draft.said.length === 0} onClick={() => { ignoreSecondTap(); change(undo); }}>{t('Desfazer')}</Button>
            <Button variant="outline" className={THIRD_BUTTON} onClick={() => setQuestion({ kind: 'other' })}>{t`Outra ${race.noun}`}</Button>
            {pending > 0
              ? <Button variant={missing.length === 0 && !showsSearch ? 'default' : 'outline'} className={THIRD_BUTTON} onClick={() => setQuestion({ kind: 'extra' })}>{t('Toque a mais')}</Button>
              : <Button variant={missing.length === 0 ? 'default' : 'outline'} className={THIRD_BUTTON} onClick={() => change(close)}>{t('Ninguém mais')}</Button>}
          </div>
          {clock}
        </>
      ),
    };
  };

  const goBack = () => {
    setIsNaming(!isSingle);
    change(current => ({ ...reopen(current), ...(isSingle && { said: [] }) }));
  };
  const getReason = (): Screen => askReason(missing[0].id, (
    <div className="grid shrink-0 grid-cols-3 gap-2">
      {backButton(goBack)}
      <Button variant="outline" className="col-span-2 h-auto min-h-14 whitespace-normal text-base leading-tight" onClick={() => change(current => ({ ...current, leavesRest: true }))}>
        {t('Deixar quem falta para depois')}
      </Button>
    </div>
  ));

  const send = () => {
    const results = people.flatMap((person): RaceResult[] => {
      const mark = getMark(draft, person.id);
      const saved = race.runners.find(({ id, heat: other }) => id === person.id && other === heat)?.score;
      // O motivo que já estava na nota, até de outro juiz, não precisa ir de novo
      const isSame = mark && 'situation' in mark && saved?.values[SITUATION_KEY]?.text === mark.situation;
      return mark && !isSame ? [{ ...person, mark, ran: ran[person.id] }] : [];
    });
    race.save(heat, results.filter(({ id }) => race.canSave(id)));
    setSent(results.filter(({ id }) => !race.canSave(id)).map(({ id }) => id));
  };
  const isUnsure = draft.hasLeft && !!draft.start && Math.abs(getDrift(draft.start, { mono: performance.now(), wall: Date.now() })) > MAX_DRIFT;
  const repeated = people.find(({ id }) => getMark(draft, id) && race.describeOtherHeat(id, heat));
  const getReview = (): Screen => ({
    key: 'conferir', title: t('Está certo?'),
    hint: isUnsure ? t('A tela apagou ou a página recarregou durante a prova. Confira os tempos.')
      : repeated ? t`${race.getName(repeated.id)} já tem resultado em outra bateria. Confira o nome.`
      : t`Para mudar, toque na ${race.noun}.`,
    body: (
      <>
        {drawBoard(({ id }) => {
          const mark = getMark(draft, id);
          const other = mark && race.describeOtherHeat(id, heat);
          return { onPick: () => setQuestion({ kind: 'person', id }), ...(mark ? showMark(id, mark) : { detail: t('Fica para depois') }), ...(other && { detail: other }) };
        })}
        <div className="grid shrink-0 grid-cols-3 gap-2">
          {backButton(goBack)}
          <Button className="col-span-2 h-auto min-h-14 whitespace-normal text-lg font-bold leading-tight" disabled={people.every(({ id }) => !getMark(draft, id))} onClick={send}>{t('Enviar resultados')}</Button>
        </div>
      </>
    ),
  });

  const crowded = people.find(({ id }) => { const mark = getMark(draft, id); return mark && 'ms' in mark && !ran[id] && !race.getRan(id, heat); });
  const STEPS = { ready: getReady, running: isNaming ? getNaming : getClock, reason: getReason, review: crowded ? () => askRan(crowded.id, goBack) : getReview };
  const { key, title, line, hint, body }: Screen = sent
    ? {
      key: 'guardada', title: t`${toSentence(heatName)} guardada`,
      body: <HeatSaved race={race} note={sent.length > 0 ? t`${describeUnmade(sent.map(race.getName))} O tempo está guardado neste celular e poderá ser enviado depois.` : undefined} next={nextHeat === null ? undefined : race.describeNext(nextHeat)} onNext={onNext} onConfirm={onConfirm} onClose={onClose} />,
    }
    : question ? getQuestion(question) : STEPS[step]();
  const context = `${toSentence(heatName)}, ${race.title}`;
  // O voltar do celular faz o mesmo que o "Voltar" da tela: um passo por vez
  const isInside = !sent && (!!question || step === 'reason' || step === 'review' || (step === 'running' && isNaming));
  useBackButton(isInside ? 1 : 0, question ? back : step === 'running' ? () => setIsNaming(false) : goBack);

  return (
    <LauncherShell
      title={context}
      description={t('Cronômetro da bateria')}
      screen={key}
      isTall
      // Com o relógio na tela não há como sair sem querer
      onClose={question?.kind === 'time' ? back : step === 'running' && !isNaming && !question ? undefined : onClose}
      header={(
        <div aria-live="polite">
          <p className="min-h-5 truncate text-sm">{line ?? context}</p>
          {title && <p className="font-display text-3xl font-bold leading-none max-[340px]:text-2xl max-[340px]:leading-none">{title}</p>}
          {hint && <p className="mt-1 text-sm leading-snug">{hint}</p>}
        </div>
      )}
    >
      {!isStored && <p role="status" className="shrink-0 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{t('Este celular não deixa guardar: não feche a página.')}</p>}
      {body}
    </LauncherShell>
  );
}

/** A tela rola sozinha só quando ninguém que falta está à vista: fora disso, a raia não sai do lugar */
function BoardArea({ draft, children }: { draft: HeatDraft; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const area = ref.current!.getBoundingClientRect();
    const rows = [...ref.current!.querySelectorAll('button')];
    const isInView = (row: Element) => { const { top, bottom } = row.getBoundingClientRect(); return top >= area.top - 4 && bottom <= area.bottom + 4; };
    if (rows.length > 0 && !rows.some(isInView)) rows[0].scrollIntoView({ block: 'nearest' });
  }, [draft]);
  return <div ref={ref} className="board-fit min-h-0 flex-1 overflow-y-auto">{children}</div>;
}
