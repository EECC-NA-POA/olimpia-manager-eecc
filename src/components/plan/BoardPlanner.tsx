import { type ReactNode, useMemo, useState } from 'react';
import { DndContext, type DragEndEvent, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { snapCenterToCursor } from '@dnd-kit/modifiers';
import { AlertTriangle, ArrowDownToLine, Check, Plus, Printer, Search, Shuffle, X } from 'lucide-react';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Bench } from '@/components/venue/Bench';
import { Figure, getTeamColors, Piece } from '@/components/venue/Piece';
import { useMediaQuery } from '@/hooks/use-mobile';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { usePlanEditor } from '@/hooks/usePlanEditor';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import {
  canMove, closeGaps, fillHeats, getHeatNumbers, getHeatRunners, getRaceScores, getRunners, getUnplaced, isDone, isFinal, isSameSeat, keepUnknown, lendHeat,
  listLanes, type Place, readHeatPlan, type Runner, type Seat, swapSeats, toPlaces,
} from '@/lib/heats';
import { getFirstName, shortenName, shortenTeam } from '@/lib/names';
import { countEntrants, describePlace, describeTurn, toSentence } from '@/lib/planText';
import { FINAL_HEAT, getHeatSettings, getResultText, SITUATION_KEY } from '@/lib/scoring';
import { joinNames, matchesSearch } from '@/lib/text';
import type { PlanBoard, PlannerProps, SeatPiece } from './board';
import { detectVisible, EDGE_SCROLL } from './detectVisible';
import { PlanAsk } from './PlanAsk';
import { PlanConflict } from './PlanConflict';
import { PlanHeader } from './PlanHeader';
import { PlanStart } from './PlanStart';
import { PlanTab, PlanTabs } from './PlanTabs';
import { SizeDialog } from './SizeDialog';
import { bit, t, tSaved } from '@/i18n/t';

const SEARCH_FROM = 8;
/** Quantas letras cabem na placa em 320 px */
const MAX_TEAM_NAME = 21;
/** Quantos aparecem na espera antes de "Ver mais" */
const BENCH_SIZE = 6;
/** Segurar um pouco para arrastar: o dedo que só rola a página não leva ninguém junto */
const TOUCH = { delay: 180, tolerance: 8 };
/** O leitor de tela já ouve a pergunta da faixa e escolhe com Enter, sem arrastar */
const SILENT = { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined };

/** O que aparece de uma vez: uma bateria ou, na fila comprida, uma página */
interface Panel {
  key: string;
  label: string;
  heat: number;
  seats: Seat[];
}

/** Montar a prova em cima do desenho: tocar na pessoa e no lugar, ou arrastar. Cada mudança se salva sozinha. */
export function BoardPlanner({ board, eventId, modality, modelId, fields, entrants, scores, canEdit: isOpen, onBack }: PlannerProps & { board: PlanBoard }) {
  const { text, words, queue, Board, Below, Sheets, FinalPicker } = board;
  const isWide = useMediaQuery('(min-width: 1024px)');
  const editor = usePlanEditor({ eventId, modelId, saved: useMemo(() => readHeatPlan(fields), [fields]), getSpot: board.getSpot, canEdit: isOpen });
  // Antes de mexer, a pessoa escolhe qual das duas montagens vale
  const canEdit = isOpen && !editor.conflict;
  const [firstSize, setFirstSize] = useState(board.size.initial);
  /** Aberta à mão, ainda sem ninguém */
  const [newTurn, setNewTurn] = useState<number | null>(null);
  const [chosenPanel, setChosenPanel] = useState<string | null>(null);
  const [picked, setPicked] = useState<Seat | null>(null);
  const [dragged, setDragged] = useState<Seat | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  /** Nulo com a busca fechada */
  const [search, setSearch] = useState<string | null>(null);
  const [question, setQuestion] = useState<'size' | 'redraw' | 'final' | null>(null);
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  // A escolha entre as duas montagens fica embaixo da janela
  if (editor.conflict && question) setQuestion(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: TOUCH }));

  const { plan } = editor;
  // Sem pergunta de tamanho, valem as regras de hoje, e não as de quando a prova foi montada
  const size = board.size.question ? plan?.size || firstSize : board.size.initial;
  const lanes = board.getLanes(size);
  /** O tamanho é quanta gente vai de cada vez, e não quantos lugares existem: mudar o número pede outro sorteio */
  const isPerTurn = !lanes || !!queue;
  const isTeam = entrants.some(({ members }) => members);
  const ids = entrants.map(({ id }) => id);
  const ownScores = getRaceScores(scores, entrants);
  // Quem já tem nota e ainda não foi montado espera um lugar como os outros
  const found = getRunners(plan, board.borrowsTurn ? lendHeat(plan, ownScores).filter(({ heat }) => heat !== null) : ownScores, ids);
  /** O lugar deixou de existir nas regras: quem estava nele volta a esperar */
  const isGone = (runner: Runner) => !board.size.question && !queue && !!lanes && runner.lane !== null && canMove(runner) && !lanes.includes(runner.lane);
  const runners = queue === 'closed' ? closeGaps(found) : found.filter(runner => !isGone(runner));
  const numbers = getHeatNumbers(runners);
  const turns = newTurn === null || numbers.includes(newTurn) ? numbers : [...numbers, newTurn];

  // Quem é quem
  const byId = useMemo(() => new Map(entrants.map(entrant => [entrant.id, entrant])), [entrants]);
  const getColor = useMemo(() => getTeamColors(entrants.map(({ branchName }) => branchName)), [entrants]);
  const getName = (id: string) => {
    const name = byId.get(id)?.name ?? t('Nome não carregado');
    return isTeam ? shortenTeam(name, entrants, MAX_TEAM_NAME) : name;
  };
  /** Como chamar em uma frase: o primeiro nome, ou mais um pouco quando ele se repete */
  const getCall = (id: string) => {
    const name = getName(id);
    if (isTeam || !byId.has(id)) return name;
    const first = getFirstName(name);
    return entrants.some(other => other.id !== id && getFirstName(other.name) === first) ? shortenName(name, 0) : first;
  };

  const unplaced = getUnplaced(entrants, runners);
  const getSeats = (heat: number): Seat[] => {
    const current = getHeatRunners(runners, heat);
    if (!lanes) {
      const hasRoom = current.length === 0 || (picked?.id !== undefined && picked.heat !== heat);
      return [...current.map(({ id }) => ({ id, heat, lane: null })), ...(hasRoom ? [{ heat, lane: null }] : [])];
    }
    const placed = current.filter(({ lane }) => lane !== null).map(({ id, lane }): Seat => ({ id, heat, lane }));
    const inUse = placed.map(({ lane }) => lane!);
    const last = Math.max(0, ...inUse);
    // Com todos numerados, o lugar do fim só abriria uma página vazia: para lá leva a barra de baixo
    const all = queue ? listLanes(queue === 'numbered' && last > 0 && unplaced.length === 0 ? last : last + 1) : [...new Set([...board.getLanes(size, heat)!, ...inUse])].sort((a, b) => a - b);
    // A nota lançada sem montagem não diz a raia: quem correu aparece embaixo das raias, e não some da bateria
    const unseated = queue ? [] : current.filter(runner => runner.lane === null && !canMove(runner)).map(({ id }): Seat => ({ id, heat, lane: null }));
    return [...all.map((lane): Seat => placed.find(seat => seat.lane === lane) ?? { heat, lane }), ...unseated];
  };
  const allowsFinal = !!FinalPicker && (runners.some(isFinal) || (getHeatSettings(fields).allowsFinal && numbers.length > 1));
  const panels = [...turns, ...(allowsFinal ? [FINAL_HEAT] : [])].flatMap((heat): Panel[] => {
    const seats = getSeats(heat);
    const { pageSize } = board;
    if (!pageSize) return [{ key: String(heat), label: toSentence(describeTurn(text, heat)), heat, seats }];
    return Array.from({ length: Math.ceil(seats.length / pageSize) }, (_, index) => {
      const page = seats.slice(index * pageSize, (index + 1) * pageSize);
      const label = board.getPageLabel?.(heat, page.map(({ lane }) => lane!), turns.length) ?? t`${page[0].lane} a ${(index + 1) * pageSize}`;
      return { key: index === 0 ? String(heat) : `${heat}-${index}`, label, heat, seats: page };
    });
  });
  const getRunner = ({ id, heat }: Seat) => runners.find(runner => runner.id === id && runner.heat === heat);
  /** Nota de parte dos jurados, ou de parte das tentativas, ainda não é resultado */
  const hasResult = (seat: Seat) => {
    const values = getRunner(seat)?.score?.values;
    return !!values && (!!values[SITUATION_KEY] || getResultText(fields, values) !== null);
  };
  const isPending = ({ seats }: Panel) => seats.some(seat => seat.id !== undefined && !hasResult(seat));
  const isFull = (panel: Panel) => panel.seats.some(({ id }) => id !== undefined) && !isPending(panel);
  const shown = panels.find(({ key }) => key === chosenPanel) ?? panels.find(isPending) ?? panels[0];
  const isInFinal = !isWide && !!shown && isFinal(shown);

  // Quem espera um lugar. Na final só entra quem foi escolhido para ela.
  const displaced = lanes ? runners.filter(runner => runner.heat !== null && runner.lane === null && isFinal(runner) === isInFinal && canMove(runner)) : [];
  const waiting: Seat[] = [
    ...(isInFinal ? [] : unplaced.map(({ id }) => ({ id, heat: null, lane: null }))),
    ...displaced.map(({ id, heat }) => ({ id, heat, lane: null })),
  ];

  /** Fila sem buraco que já começou só recebe gente no fim */
  const hasStarted = (heat: number | null) => queue === 'closed' && heat !== null && getHeatRunners(runners, heat).some(isDone);
  const isLocked = (seat: Seat) => {
    const runner = getRunner(seat);
    return !canEdit || (!!runner && (!canMove(runner) || hasStarted(seat.heat)));
  };
  /** A escolha some se, enquanto isso, a pessoa mudou de lugar ou o lugar foi ocupado */
  const isStillThere = (seat: Seat) => seat.id === undefined
    ? !runners.some(({ heat, lane }) => heat === seat.heat && lane === seat.lane)
    : waiting.some(other => isSameSeat(other, seat)) || (runners.some(runner => isSameSeat(runner, seat)) && !isLocked(seat));
  const hand = picked && canEdit && isStillThere(picked) ? picked : null;
  const isOnBench = (seat: Seat) => seat.lane === null && (!!lanes || seat.heat === null);
  /** Duas pessoas na espera ou na mesma onda, ou dois lugares vazios: trocar não muda nada */
  const isPointless = (a: Seat, b: Seat) => a.id === undefined || b.id === undefined
    ? a.id === b.id
    : (isOnBench(a) && isOnBench(b)) || (!lanes && a.heat === b.heat);

  const save = (places: Place[], message: string, newSize = size) => {
    const all = keepUnknown(queue === 'closed' ? closeGaps(places) : places, plan, ids);
    editor.change({ ...plan, isDraft: plan?.isDraft ?? true, size: newSize, places: all }, message);
    setPicked(null);
  };

  const describe = (place: { heat: number | null; lane: number | null }) => describePlace(text, place, turns.length);
  /** "a raia 4" ou, sem lugar marcado, "a onda 3" */
  const describeSeat = ({ heat, lane }: Seat) => lane === null
    ? heat === FINAL_HEAT ? t('a final') : t`${text.turn.isMasculine ? bit`o` : bit`a`} ${describeTurn(text, heat!)}`
    : t`${text.isLaneMasculine ? bit`o` : bit`a`} ${text.getLane(lane)}`;

  const swap = (a: Seat, b: Seat) => {
    const [person, place] = a.id !== undefined ? [a, b] : [b, a];
    const name = getCall(person.id!);
    const message = place.id === undefined
      ? place.heat === null ? t`${name} está ${words.without}.` : `${name}: ${describe(place)}.`
      : isOnBench(person) ? t`${name} entrou no lugar de ${getCall(place.id)}, que está ${words.without}.`
      : isOnBench(place) ? t`${getCall(place.id)} entrou no lugar de ${name}, que está ${words.without}.`
      : t`${name} e ${getCall(place.id)} trocaram de lugar.`;
    save(swapSeats(toPlaces(runners), a, b), message);
  };

  const pick = (seat: Seat) => {
    // Quem toca duas vezes seguidas pegaria e largaria a mesma pessoa
    ignoreSecondTap();
    if (hand && isSameSeat(hand, seat)) setPicked(null);
    else if (!hand || isPointless(hand, seat)) setPicked(seat);
    // Sem lugar marcado ninguém troca com ninguém: tocar em alguém é ir para a mesma vez
    else if (!lanes && hand.id !== undefined && seat.id !== undefined) {
      if (seat.heat === null) setPicked(seat);
      else swap(hand, { heat: seat.heat, lane: null });
    } else swap(hand, seat);
  };

  const openPanel = ({ key, heat }: Panel) => {
    // Sem lugar marcado, a aba é o lugar: tocar nela com alguém na mão leva a pessoa para lá
    if (hand?.id !== undefined && !lanes && hand.heat !== heat) swap(hand, { heat, lane: null });
    else if (shown && isFinal(shown) !== (heat === FINAL_HEAT)) setPicked(null);
    setChosenPanel(key);
  };

  const openTurn = () => {
    const heat = (numbers.at(-1) ?? 0) + 1;
    setNewTurn(heat);
    if (hand?.id !== undefined && !lanes) swap(hand, { heat, lane: null });
    setChosenPanel(String(heat));
  };

  /** Sorteia quem está sem lugar. Com `from` vazio, sorteia todo mundo. */
  const fill = (from: Runner[], newSize = size) => {
    const placed = (board.fill ?? fillHeats)({
      runners: from, people: getUnplaced(entrants, from), size: newSize, lanes: board.getFillOrder?.(newSize) ?? board.getLanes(newSize),
    });
    save([...toPlaces(from), ...placed], from.length === 0 ? t`Pronto. Toque em uma ${isTeam ? bit`equipe` : bit`pessoa`} para mudar.`
      : placed.length > 2 ? t`${countEntrants(placed.length, isTeam)} com lugar.`
      : placed.map(place => `${getCall(place.id)}: ${describe(place)}.`).join(' '), newSize);
    setChosenPanel(null);
  };

  /** Quem está em um lugar que não existe com este tamanho */
  const isOutside = (newSize: number) => (runner: Runner) =>
    !isPerTurn && runner.lane !== null && canMove(runner) && !board.getLanes(newSize)!.includes(runner.lane);
  const hasResults = runners.some(isDone);
  const redraws = isPerTurn && !hasResults;

  /** O que muda com este tamanho, dito antes de mudar */
  const describeResize = (newSize: number) => {
    if (redraws) return t`${text.turn.isMasculine ? bit`Os` : bit`As`} ${text.turn.many} vão ser ${text.turn.isMasculine ? bit`sorteados` : bit`sorteadas`} de novo.${plan?.isDraft === false ? bit` Os atletas já veem onde estão hoje.` : bit``}`;
    if (isPerTurn) return t('Vale só para quem entrar daqui para a frente.');
    const leaving = runners.filter(isOutside(newSize)).map(({ id }) => getCall(id));
    return leaving.length > 0 && t`${leaving.length <= 3 ? joinNames(leaving) : countEntrants(leaving.length, isTeam)} ${leaving.length === 1 ? bit`fica` : bit`ficam`} ${words.without}.`;
  };
  const countSize = (value: number) => `${(board.size.question!.format ?? String)(value)} ${board.size.question!.unit}`;
  const resize = (newSize: number) => {
    if (redraws) fill([], newSize);
    else save(toPlaces(runners.filter(runner => !isOutside(newSize)(runner))), t`Agora são ${countSize(newSize)}.`, newSize);
    setQuestion(null);
  };

  const toPiece = (seat: Seat): SeatPiece => {
    const { id, lane } = seat;
    const person = id === undefined ? undefined : byId.get(id);
    const values = getRunner(seat)?.score?.values;
    const situation = values?.[SITUATION_KEY]?.text;
    const piece: SeatPiece = {
      lane,
      ...(id === undefined ? waiting.length === 0 && { detail: board.getFreeDetail?.(seat, runners, getCall) } : {
        number: person?.number,
        name: isTeam ? getName(id) : shortenName(getName(id)),
        detail: (situation && board.describeSituation?.(situation)) ?? (situation && tSaved(situation)) ?? (person && board.getDetail?.(person, plan)) ?? (isTeam ? undefined : [person?.number && t`Nº ${person.number}`, person?.branchName].filter(Boolean).join(', ')),
        color: getColor(person?.branchName ?? ''),
        isWoman: person?.isWoman,
        result: values ? getResultText(fields, values) ?? undefined : undefined,
        tone: situation ? 'muted' : undefined,
      }),
    };
    if (isLocked(seat)) return { ...piece, onPick: id !== undefined && !hand && board.onOpen ? () => board.onOpen!(id) : undefined };
    const live: SeatPiece = { ...piece, onPick: () => pick(seat), drag: seat };
    if (!hand) return live;
    if (isSameSeat(hand, seat)) return { ...live, tone: 'selected', action: id === undefined ? t('Esperando a pessoa') : t('Na sua mão') };
    if (isPointless(hand, seat)) return live;
    if (hand.id === undefined) return { ...live, action: t`Vai para ${describeSeat(hand)}` };
    if (!lanes && id !== undefined) return live;
    const name = getCall(hand.id);
    const action = id === undefined ? words.putHere ?? t('Colocar aqui') : isOnBench(hand) ? t`Dá o lugar para ${name}` : t`Troca com ${name}`;
    return { ...live, tone: 'target', action };
  };

  const dragEnd = ({ active, over, delta }: DragEndEvent) => {
    setDragged(null);
    const from = active.data.current as Seat;
    const target = over?.data.current;
    if (target?.onDrop) target.onDrop();
    else if (target && !isSameSeat(from, target as Seat)) pick(target as Seat);
    // Quem aperta devagar, sem arrastar, só quis escolher a pessoa
    else if (Math.hypot(delta.x, delta.y) > TOUCH.tolerance) setPicked(null);
  };

  const describeAll = (id: string) => toSentence(joinNames(runners.filter(runner => runner.id === id && runner.heat !== null).map(describe)) || words.without);
  const header = (
    <>
      <PlanHeader modality={modality} title={board.title} onBack={onBack}>
        {!isWide && turns.length > 0 && entrants.length >= SEARCH_FROM && (
          <Button variant="outline" onClick={() => setSearch(search === null ? '' : null)}>
            {search === null ? <Search className="mr-2 h-4 w-4" /> : <X className="mr-2 h-4 w-4" />}
            {search === null ? t('Achar') : t('Fechar')}
          </Button>
        )}
      </PlanHeader>
      {editor.conflict && (
        <PlanConflict
          conflict={editor.conflict}
          describe={id => byId.has(id) && <><strong>{getName(id)}:</strong> {describeAll(id)}{plan?.order?.[id] && board.getDetail?.(byId.get(id)!, plan)}</>}
        />
      )}
    </>
  );

  if (turns.length === 0) {
    return (
      <div className="space-y-3">
        {header}
        {canEdit ? (
          <PlanStart board={board} count={entrants.length} isTeam={isTeam} size={size} onResize={setFirstSize} onDraw={() => fill([])} onManual={() => setNewTurn(1)} />
        ) : <p className="rounded-lg bg-muted p-4">{t('Esta prova não foi montada.')}</p>}
      </div>
    );
  }

  const getPlaces = (id: string): Seat[] => [...runners, ...waiting].filter(seat => seat.id === id).map(({ heat, lane }) => ({ id, heat, lane }));
  const goTo = (id: string) => {
    const [seat] = getPlaces(id);
    const panel = seat && panels.find(({ heat, seats }) => heat === seat.heat && seats.some(other => other.id === id));
    if (panel) setChosenPanel(panel.key);
    setSearch(null);
    setPicked(seat && !isLocked(seat) ? seat : null);
  };
  const matches = search?.trim() ? entrants.filter(({ name, number }) => matchesSearch(name, search) || Number(number) === Number(search)) : [];
  const finder = (search !== null || isWide) && entrants.length >= SEARCH_FROM && (
    <div className="space-y-2">
      <SearchInput label={isTeam ? t('Achar uma equipe') : t('Achar pelo nome ou número')} value={search ?? ''} onChange={setSearch} />
      {search?.trim() && matches.length === 0 && <p className="py-3 text-center">{t('Ninguém com este nome ou número nesta prova.')}</p>}
      <ChoiceList
        label={t('Encontrados')}
        value={null}
        choices={matches.slice(0, 8).map(({ id, name }) => ({
          value: id, label: name, hint: describeAll(id),
        }))}
        onPick={goTo}
      />
    </div>
  );

  const benchLimit = showsAll ? Infinity : isWide ? BENCH_SIZE * 2 : BENCH_SIZE;
  const benchSeats = waiting.filter((seat, index) => index < benchLimit || (hand && isSameSeat(hand, seat)));
  const benchTitle = waiting.length > 0 ? words.waiting : words.complete;
  const bench = canEdit && (waiting.length > 0 || !isInFinal) && (
    <Bench
      title={benchTitle}
      people={benchSeats.map(seat => ({ ...toPiece(seat), id: `${seat.id}:${seat.heat}` }))}
      pose={board.pose}
      dropLabel={words.takeOut}
      onDrop={hand?.id !== undefined && !isOnBench(hand) ? () => swap(hand, { heat: null, lane: null }) : undefined}
      more={benchSeats.length < waiting.length ? { label: t`Ver mais ${waiting.length - benchSeats.length}`, onClick: () => setShowsAll(true) } : undefined}
    />
  );

  const drawPanel = (panel: Panel, children?: ReactNode) => {
    const current = getHeatRunners(runners, panel.heat);
    if (isFinal(panel) && current.length === 0) {
      return (
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          <p>{t`Depois das ${text.turn.many}, escolha quem vai para a final. Os melhores já vêm marcados.`}</p>
          {canEdit && <Button size="lg" className="w-full text-base" onClick={() => setQuestion('final')}>{t('Escolher quem faz a final')}</Button>}
        </div>
      );
    }
    return (
      <>
        <Board seats={panel.seats.map(toPiece)} label={panels.length > 1 ? panel.label : getModalityLabel(modality)} size={size}>{children}</Board>
        {!queue && !board.getFreeDetail && size > 1 && !isFinal(panel) && numbers.length > 1 && current.length === 1 && isPending(panel) && (
          <p className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            {t`Só ${countEntrants(1, isTeam)} ${text.turn.isMasculine ? bit`neste` : bit`nesta`} ${text.turn.one}. Dá para trazer mais alguém para cá.`}
          </p>
        )}
        {canEdit && isFinal(panel) && !current.some(isDone) && (
          <Button variant="outline" className="mt-3 w-full" onClick={() => setQuestion('final')}>{t('Mudar quem faz a final')}</Button>
        )}
      </>
    );
  };

  const ask = canEdit && (
    <PlanAsk
      question={!hand ? null
        : hand.id === undefined ? [t('Quem vai para'), `${describeSeat(hand)}?`]
        : [t('Para onde vai'), `${isTeam ? getName(hand.id) : shortenName(getName(hand.id), 18)}?`]}
      text={editor.lastText ?? (waiting.length > 0 || runners.some(runner => !isLocked(runner)) ? words.help : undefined)}
      status={editor.status}
      onRetry={editor.retry}
      onCancel={() => setPicked(null)}
      onUndo={editor.lastText ? editor.undo : undefined}
    />
  );
  const below = Below && (
    <Below
      eventId={eventId}
      plan={plan}
      entrants={entrants}
      handId={hand?.id}
      canEdit={canEdit}
      onChange={(next, message) => { editor.change(next, message); setPicked(null); }}
    />
  );
  /** Quem se atrasou vai para depois do último número */
  const last = queue === 'numbered' && hand?.id !== undefined ? Math.max(0, ...runners.map(({ lane }) => lane ?? 0)) : 0;
  /** Se todos cabem na mesma fila, a tela nem fala em outra */
  const isOneQueue = queue === 'closed' && turns.length === 1 && entrants.length <= size;
  const canOpenTurn = canEdit && !board.isSingleTurn && !isOneQueue && (newTurn === null || numbers.includes(newTurn));
  const newTurnLabel = t`${text.turn.isMasculine ? bit`Novo` : bit`Nova`} ${text.turn.one}`;
  const actions = (
    <div className="grid gap-2">
      {canEdit && unplaced.length > 0 && numbers.length > 0 && !hand && (
        <Button size="lg" variant="outline" className="border-primary text-base text-primary" onClick={() => fill(runners)}>
          <Shuffle className="mr-2 h-4 w-4 shrink-0" />
          {t('Colocar quem falta')}
        </Button>
      )}
      {/* Antes de escolher qual montagem fica, a folha podia sair com a que não vale */}
      {numbers.length > 0 && !editor.conflict && (
        <Button variant="outline" onClick={() => setPrintedAt(new Date())}>
          <Printer className="mr-2 h-4 w-4" />
          {t('Imprimir as folhas')}
        </Button>
      )}
      {canEdit && board.size.question && <Button variant="ghost" onClick={() => setQuestion('size')}>{t`${countSize(size)}: mudar`}</Button>}
      {canEdit && numbers.length > 0 && !hasResults && (
        <Button variant="ghost" onClick={() => plan?.isDraft === false ? setQuestion('redraw') : fill([])}>{t('Sortear tudo de novo')}</Button>
      )}
    </div>
  );

  return (
    <DndContext
      sensors={sensors}
      autoScroll={EDGE_SCROLL}
      collisionDetection={detectVisible}
      accessibility={{ announcements: SILENT, screenReaderInstructions: { draggable: '' } }}
      onDragStart={({ active }) => {
        const seat = active.data.current as Seat;
        setPicked(seat);
        setDragged(seat);
      }}
      onDragEnd={dragEnd}
      onDragCancel={() => { setDragged(null); setPicked(null); }}
    >
      {isWide ? (
        <div className="grid grid-cols-[19rem_minmax(0,1fr)] items-start gap-6">
          <div className="sticky top-[calc(var(--shell-top)+1rem)] max-h-[calc(100vh-var(--shell-top)-2rem)] space-y-4 overflow-y-auto pb-4 pr-1">
            {header}
            {ask}
            {finder}
            {bench && <Board seats={[]} label={benchTitle} size={size}>{bench}</Board>}
            {below}
            {actions}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(20.5rem,1fr))] items-start gap-x-5 gap-y-7">
            {panels.map(panel => (
              <section key={panel.key} aria-label={panels.length > 1 ? panel.label : undefined}>
                {panels.length > 1 && (
                  <h2 className="mb-1.5 flex items-center gap-2 font-display text-2xl font-bold">
                    {panel.label}
                    {isFull(panel) && <Check className="h-5 w-5 text-primary" aria-label={t('com resultado')} />}
                  </h2>
                )}
                {drawPanel(panel)}
              </section>
            ))}
            {canOpenTurn && <Button variant="outline" className="h-14 border-dashed" onClick={openTurn}><Plus className="mr-2 h-4 w-4" />{newTurnLabel}</Button>}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-xl space-y-3">
          {header}
          {finder}
          {!search?.trim() && (
            <>
              {ask}
              <div>
                {(panels.length > 1 || canOpenTurn) && (
                  <PlanTabs surface={board.surface} label={toSentence(text.turn.many)}>
                    {panels.map(panel => (
                      <PlanTab
                        key={panel.key}
                        id={panel.key}
                        label={panel.label}
                        isShown={panel === shown}
                        isFull={isFull(panel)}
                        isTarget={!lanes && hand?.id !== undefined && hand.heat !== panel.heat}
                        onClick={() => openPanel(panel)}
                      />
                    ))}
                    {canOpenTurn && <button type="button" className="is-new" aria-label={newTurnLabel} onClick={openTurn}><Plus className="inline h-5 w-5" /></button>}
                  </PlanTabs>
                )}
                {drawPanel(shown, bench)}
              </div>
              {below}
              {actions}
            </>
          )}
        </div>
      )}

      {hand && last > 0 && hand.lane !== last ? (
        <div className="mx-auto mt-4 max-w-xl lg:max-w-none">
          <ActionBar>
            <Button size="lg" className="w-full text-base" onClick={() => swap(hand, { heat: numbers[0], lane: last + 1 })}>
              <ArrowDownToLine className="mr-2 h-4 w-4" />
              {t('Vai para o fim')}
            </Button>
          </ActionBar>
        </div>
      ) : canEdit && plan?.isDraft && plan.places.length > 0 && (
        <div className="mx-auto mt-4 max-w-xl lg:max-w-none">
          <ActionBar>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-sm">{words.draft ?? t('Por enquanto, só a organização e os juízes veem.')}</p>
              <Button size="lg" className="flex-1 text-base sm:flex-none" onClick={editor.show}>{t('Mostrar aos atletas')}</Button>
            </div>
          </ActionBar>
        </div>
      )}

      <DragOverlay dropAnimation={null} modifiers={[snapCenterToCursor]} style={{ pointerEvents: 'none' }}>
        {dragged?.id !== undefined && (
          <div className="board-drag is-selected">
            <Piece
              name={getCall(dragged.id)}
              color={getColor(byId.get(dragged.id)?.branchName ?? '')}
              figure={<Figure pose={board.pose} isWoman={byId.get(dragged.id)?.isWoman} />}
              hole={null}
            />
          </div>
        )}
      </DragOverlay>

      {printedAt && (
        <Sheets key={printedAt.getTime()} title={getModalityLabel(modality)} fields={fields} printedAt={printedAt} runners={runners} entrants={entrants} size={size} plan={plan} />
      )}
      {question === 'size' && (
        <SizeDialog
          board={board}
          size={size}
          describeChange={describeResize}
          onPick={resize}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'redraw' && (
        <ConfirmDialog
          title={t('Sortear tudo de novo?')}
          description={t('Os atletas já estão vendo onde vão. Quase todo mundo muda de lugar, e as folhas impressas deixam de valer. Se a prova já começou, não sorteie.')}
          confirmLabel={t('Sortear de novo')}
          destructive
          onConfirm={() => { setQuestion(null); fill([]); }}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'final' && FinalPicker && (
        <FinalPicker
          modality={modality}
          fields={fields}
          entrants={entrants}
          runners={runners}
          size={size}
          onPick={places => {
            save([...toPlaces(runners.filter(runner => !isFinal(runner))), ...places], t`Final com ${countEntrants(places.length, isTeam)}.`);
            setChosenPanel(String(FINAL_HEAT));
            setQuestion(null);
          }}
          onClose={() => setQuestion(null)}
        />
      )}
    </DndContext>
  );
}
