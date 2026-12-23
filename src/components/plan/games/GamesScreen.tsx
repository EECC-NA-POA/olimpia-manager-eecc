import { type CSSProperties, type ReactNode, useState } from 'react';
import { DndContext, type DragEndEvent, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { snapCenterToCursor } from '@dnd-kit/modifiers';
import { AlertTriangle, ChevronLeft, ChevronRight, Printer, Search, Shuffle, UserMinus, X } from 'lucide-react';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Bench } from '@/components/venue/Bench';
import { COURTS } from '@/components/venue/courts';
import { Figure, Piece } from '@/components/venue/Piece';
import { useMediaQuery } from '@/hooks/use-mobile';
import { getModalityLabel } from '@/hooks/useEventModalities';
import type { Seat } from '@/lib/heats';
import { countEntrants, countNoun, toSentence } from '@/lib/planText';
import { matchesSearch } from '@/lib/text';
import '@/styles/boards/games.css';
import type { PlannerProps } from '../board';
import { PlanAsk } from '../PlanAsk';
import { PlanHeader } from '../PlanHeader';
import { PlanTab, PlanTabs } from '../PlanTabs';
import { type GameTab, getGroupTitle, listTabs } from './gamePages';
import { CourtsDialog, GroupDialog, TieDialog } from './GamesDialogs';
import { GameSheets } from './GameSheets';
import { GamesStart } from './GamesStart';
import { useGamesPlan } from './useGamesPlan';
import { describeOpenSlot } from './words';

const SEARCH_FROM = 8;
/** Quantos aparecem na espera antes de "Ver mais" */
const BENCH_SIZE = 6;
/** Segurar um pouco para arrastar: o dedo que só rola a página não leva ninguém junto */
const TOUCH = { delay: 180, tolerance: 8 };
/** O leitor de tela já ouve a pergunta da faixa e escolhe com Enter, sem arrastar */
const SILENT = { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined };

const Notice = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm leading-5 text-amber-900">
    <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
    <div className="min-w-0 flex-1 space-y-2">{children}</div>
  </div>
);

/** Montar os jogos em cima do desenho: tocar em quem joga e no lugar, ou arrastar. Cada mudança se salva sozinha. */
export function GamesScreen(props: PlannerProps) {
  const { modality, entrants, canEdit, onBack } = props;
  const games = useGamesPlan(props);
  const { rules, noun, editor, plan, tournament, hand, isTeam, hasStarted, unplaced, ties } = games;
  const { family, place } = rules.sport;
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [chosenTab, setChosenTab] = useState<GameTab['id'] | null>(null);
  /** A página de cada aba. Sem escolha, a primeira em que ainda falta jogar. */
  const [chosenPages, setChosenPages] = useState<Partial<Record<GameTab['id'], number>>>({});
  const [dragged, setDragged] = useState<Seat | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  /** Nulo com a busca fechada */
  const [search, setSearch] = useState<string | null>(null);
  const [question, setQuestion] = useState<'courts' | 'redraw' | 'tie' | null>(null);
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  const [isRedrawing, setIsRedrawing] = useState(false);
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: TOUCH }));

  const header = (
    <PlanHeader modality={modality} onBack={onBack}>
      {!isWide && plan && !isRedrawing && entrants.length >= SEARCH_FROM && (
        <Button variant="outline" onClick={() => setSearch(search === null ? '' : null)}>
          {search === null ? <Search className="mr-2 h-4 w-4" /> : <X className="mr-2 h-4 w-4" />}
          {search === null ? 'Achar' : 'Fechar'}
        </Button>
      )}
    </PlanHeader>
  );

  if (!plan || isRedrawing) {
    return (
      <div className="space-y-3">
        {header}
        {canEdit ? (
          <GamesStart
            rules={rules}
            entrants={entrants}
            getColor={games.getColor}
            current={plan ? { groupCount: plan.groups?.length ?? 0, courts: plan.size / 2 } : undefined}
            onDraw={choice => { games.draw(choice); setIsRedrawing(false); setChosenTab(null); setChosenPages({}); }}
            onCancel={plan ? () => setIsRedrawing(false) : undefined}
          />
        ) : <p className="rounded-lg bg-muted p-4">{noun.isMasculine ? 'Os' : 'As'} {noun.many} desta prova não foram {noun.isMasculine ? 'montados' : 'montadas'}.</p>}
      </div>
    );
  }

  const tabs = listTabs(games, isWide, setOpenGroup);
  const isTabDone = ({ pages }: GameTab) => pages.every(({ isDone }) => isDone);
  const tab = tabs.find(({ id }) => id === chosenTab) ?? tabs.find(other => !isTabDone(other)) ?? tabs[0];
  const firstOpen = tab.pages.findIndex(({ isDone }) => !isDone);
  const pageIndex = Math.min(chosenPages[tab.id] ?? (firstOpen < 0 ? 0 : firstOpen), tab.pages.length - 1);
  const page = tab.pages[pageIndex];
  const openPage = (id: GameTab['id'], index: number) => { setChosenTab(id); setChosenPages({ ...chosenPages, [id]: index }); };

  /** A primeira página em que a pessoa ainda joga, na aba que está aberta ou na outra */
  const findPage = (id: string) => {
    const places = [tab, ...tabs.filter(other => other !== tab)].flatMap(({ id: tabId, pages }) =>
      pages.map(({ ids, isDone }, index) => ({ tabId, index, isDone, isThere: ids.includes(id) }))).filter(({ isThere }) => isThere);
    return places.find(({ isDone }) => !isDone) ?? places[0];
  };
  const describeEntrant = (id: string) => {
    if (unplaced.some(other => other.id === id)) return `Sem ${noun.one}`;
    const own = tournament.games.filter(({ sides }) => sides.some(side => side.id === id));
    const group = plan.groups?.findIndex(ids => ids.includes(id)) ?? -1;
    return group >= 0 && family !== 'court' ? getGroupTitle(games, group)
      : `${toSentence(own.length === 1 ? noun.one : noun.many)} ${own.map(({ number }) => number).join(', ')}`;
  };
  const goTo = (id: string) => {
    const found = findPage(id);
    if (found) openPage(found.tabId, found.index);
    setSearch(null);
    games.hold({ id, heat: null, lane: null });
  };
  const matches = search?.trim() ? entrants.filter(({ name, number }) => matchesSearch(name, search) || Number(number) === Number(search)) : [];
  const finder = (search !== null || isWide) && entrants.length >= SEARCH_FROM && (
    <div className="space-y-2">
      <SearchInput label={isTeam ? 'Achar uma equipe' : 'Achar pelo nome ou número'} value={search ?? ''} onChange={setSearch} />
      {search?.trim() && matches.length === 0 && <p className="py-3 text-center">Ninguém com este nome ou número nesta prova.</p>}
      <ChoiceList label="Encontrados" value={null} choices={matches.slice(0, 8).map(({ id, name }) => ({ value: id, label: name, hint: describeEntrant(id) }))} onPick={goTo} />
    </div>
  );

  const dragEnd = ({ active, over, delta }: DragEndEvent) => {
    setDragged(null);
    const from = active.data.current as Seat;
    const target = over?.data.current;
    if (target?.onDrop) target.onDrop();
    else if (target && target !== from) games.pick(target as Seat);
    // Quem aperta devagar, sem arrastar, só quis escolher a pessoa
    else if (Math.hypot(delta.x, delta.y) > TOUCH.tolerance) games.drop();
  };

  const isGrouped = !!plan.groups;
  const everyone = isTeam ? 'Toda equipe tem' : 'Todo mundo tem';
  const benchLimit = showsAll ? Infinity : isWide ? BENCH_SIZE * 2 : BENCH_SIZE;
  const benchPeople = unplaced.filter(({ id }, index) => index < benchLimit || hand?.id === id);
  const benchWord = isGrouped && family !== 'court' ? 'grupo' : noun.one;
  const bench = canEdit && (unplaced.length > 0 || games.takeOut) && (
    <Bench
      title={unplaced.length > 0 ? `Sem ${benchWord} (${unplaced.length})` : `${everyone} ${benchWord}`}
      people={benchPeople.map(({ id }) => ({ ...games.toEntrantPiece(id), id }))}
      pose="stand"
      dropLabel={family === 'court' ? `Tirar dos ${noun.many}` : 'Tirar do grupo'}
      onDrop={games.takeOut}
      more={benchPeople.length < unplaced.length ? { label: `Ver mais ${unplaced.length - benchPeople.length}`, onClick: () => setShowsAll(true) } : undefined}
    />
  );
  const ask = (
    <PlanAsk
      question={!hand ? null
        : hand.id === undefined ? ['Quem vai para', `o ${games.describeGroup(hand.heat!)}?`]
        : games.isHandHeld ? [`${games.getLabel(hand.id)} já jogou.`, 'Só troca de lado.']
        : ['Para onde vai', `${games.getLabel(hand.id)}?`]}
      text={editor.lastText ?? (canEdit ? `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois no lugar dela.` : undefined)}
      status={editor.status}
      onRetry={editor.retry}
      onCancel={games.drop}
      onUndo={editor.lastText ? editor.undo : undefined}
    />
  );
  const summary = [
    countEntrants(entrants.length - unplaced.length, isTeam),
    isGrouped && plan.groups!.length > 1 && countNoun(plan.groups!.length, { one: 'grupo', many: 'grupos' }),
    `${countNoun(tournament.games.length, noun)} em ${countNoun(plan.size / 2, place)}`,
  ].filter(Boolean).join(', ');
  const notices = canEdit && (
    <>
      {ties.length > 0 && (
        <Notice>
          <p>Empate que a conta não separou. Falta dizer quem passa em {describeOpenSlot(rules, ties[0].slot)}.</p>
          <Button size="sm" className="min-h-11 text-base" onClick={() => setQuestion('tie')}>Escolher quem passa</Button>
        </Notice>
      )}
      {family === 'fight' && !hasStarted && <Notice>O sorteio não sabe o peso. Confira antes de mostrar.</Notice>}
      {unplaced.length > 0 && !games.fillMissing && (
        <Notice>
          {hasStarted
            ? `${toSentence(noun.many)} já com resultado: quem chegou agora só entra no lugar de quem não vem mais. Toque em quem chegou e depois em quem saiu.`
            : `Para dar ${noun.one} a quem falta, sorteie tudo de novo.`}
        </Notice>
      )}
    </>
  );
  const actions = (
    <div className="grid gap-2">
      {games.fillMissing && !hand && (
        <Button size="lg" variant="outline" className="border-primary text-base text-primary" onClick={games.fillMissing}>
          <Shuffle className="mr-2 h-4 w-4 shrink-0" />
          Colocar quem falta
        </Button>
      )}
      {games.takeOutGone && (
        <Button size="lg" variant="outline" className="border-primary text-base text-primary" onClick={games.takeOutGone}>
          <UserMinus className="mr-2 h-4 w-4 shrink-0" />
          Tirar quem saiu da prova
        </Button>
      )}
      <Button variant="outline" onClick={() => setPrintedAt(new Date())}>
        <Printer className="mr-2 h-4 w-4" />
        {family === 'court' ? 'Imprimir a folha' : 'Imprimir as folhas'}
      </Button>
      {canEdit && <Button variant="ghost" onClick={() => setQuestion('courts')}>{countNoun(plan.size / 2, place)}: mudar</Button>}
      {canEdit && !hasStarted && (
        <Button variant="ghost" onClick={() => plan.isDraft ? setIsRedrawing(true) : setQuestion('redraw')}>Sortear tudo de novo</Button>
      )}
    </div>
  );

  // O salão é do chão do esporte. As quadras já têm o delas, e ficam em um piso neutro.
  const { floor, rim, hole } = COURTS[rules.venue];
  const isDark = family !== 'court' && !['table', 'paddle'].includes(rules.venue);
  const room = {
    className: `games-room ${isDark ? 'is-dark' : ''}`,
    style: (family === 'court' ? {} : { '--floor': floor, '--rim': rim, ...(!isDark && { '--hole': hole }) }) as CSSProperties,
  };
  const step = (by: number) => openPage(tab.id, pageIndex + by);
  const pager = (tab.pages.length > 1 || tab.id === 'knockout') && (
    <div className="games-pager">
      <button type="button" aria-label="Anteriores" disabled={pageIndex === 0} onClick={() => step(-1)}><ChevronLeft aria-hidden /></button>
      <p aria-live="polite">{page.label}</p>
      <button type="button" aria-label="Próximos" disabled={pageIndex === tab.pages.length - 1} onClick={() => step(1)}><ChevronRight aria-hidden /></button>
    </div>
  );
  const hall = (
    <div>
      {tabs.length > 1 && (
        <PlanTabs surface="games" label="O que ver">
          {tabs.map(other => <PlanTab key={other.id} id={other.id} label={other.label} isShown={other === tab} isFull={isTabDone(other)} onClick={() => setChosenTab(other.id)} />)}
        </PlanTabs>
      )}
      <div className="games-hall">
        {pager}
        {page.draw()}
        {!isWide && bench}
      </div>
    </div>
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{ announcements: SILENT, screenReaderInstructions: { draggable: '' } }}
      onDragStart={({ active }) => {
        const seat = active.data.current as Seat;
        games.hold(seat);
        setDragged(seat);
      }}
      onDragEnd={dragEnd}
      onDragCancel={() => { setDragged(null); games.drop(); }}
    >
      {isWide ? (
        <div className="grid grid-cols-[19rem_minmax(0,1fr)] items-start gap-6">
          <div className="sticky top-[calc(var(--shell-top)+1rem)] max-h-[calc(100vh-var(--shell-top)-2rem)] space-y-4 overflow-y-auto pb-4 pr-1">
            {header}
            <p className="text-gray-700">{summary}</p>
            {ask}
            {notices}
            {finder}
            {bench && <div {...room}><div className="games-hall">{bench}</div></div>}
            {actions}
          </div>
          <div {...room}>{hall}</div>
        </div>
      ) : (
        <div className="mx-auto max-w-xl space-y-3">
          {header}
          {finder}
          {!search?.trim() && (
            <>
              <p className="text-gray-700">{summary}</p>
              {notices}
              {ask}
              <div {...room}>{hall}</div>
              {actions}
            </>
          )}
        </div>
      )}

      {canEdit && plan.isDraft && (
        <div className="mx-auto mt-4 max-w-xl lg:max-w-none">
          <ActionBar>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-sm">Por enquanto, só a organização e os juízes veem.</p>
              <Button size="lg" className="flex-1 text-base sm:flex-none" onClick={editor.show}>Mostrar aos atletas</Button>
            </div>
          </ActionBar>
        </div>
      )}

      <DragOverlay dropAnimation={null} modifiers={[snapCenterToCursor]}>
        {dragged?.id !== undefined && (
          <div className="board-drag is-selected">
            <Piece name={games.getCall(dragged.id)} color={games.getColor(dragged.id)} figure={<Figure pose="stand" isWoman={games.byId.get(dragged.id)?.isWoman} />} hole={null} />
          </div>
        )}
      </DragOverlay>

      {printedAt && <GameSheets key={printedAt.getTime()} games={games} title={getModalityLabel(modality)} printedAt={printedAt} />}
      {question === 'courts' && <CourtsDialog games={games} count={entrants.length - unplaced.length} onClose={() => setQuestion(null)} />}
      {question === 'tie' && <TieDialog games={games} onClose={() => setQuestion(null)} />}
      {openGroup !== null && plan.groups?.[openGroup] && <GroupDialog games={games} group={openGroup} title={getGroupTitle(games, openGroup)} onClose={() => setOpenGroup(null)} />}
      {question === 'redraw' && (
        <ConfirmDialog
          title="Sortear tudo de novo?"
          description="Os atletas já estão vendo onde jogam. Quase todo mundo muda de lugar, e as folhas impressas deixam de valer."
          confirmLabel="Sortear de novo"
          destructive
          onConfirm={() => { setQuestion(null); setIsRedrawing(true); }}
          onClose={() => setQuestion(null)}
        />
      )}
    </DndContext>
  );
}
