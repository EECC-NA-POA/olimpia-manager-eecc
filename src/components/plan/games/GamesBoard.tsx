import { type CSSProperties, type ReactNode, useRef, useState } from 'react';
import { DndContext, type DragEndEvent, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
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
import { describeOpenSlot, getGameVerb } from '@/lib/gameText';
import type { Seat } from '@/lib/heats';
import { countEntrants, countNoun, ofNoun, toSentence } from '@/lib/planText';
import { matchesSearch } from '@/lib/text';
import type { PlannerProps } from '../board';
import { detectVisible, EDGE_SCROLL } from '../detectVisible';
import { PlanAsk } from '../PlanAsk';
import { PlanConflict } from '../PlanConflict';
import { PlanHeader } from '../PlanHeader';
import { PlanTab, PlanTabs } from '../PlanTabs';
import { type GameTab, getGroupTitle, listTabs } from './gamePages';
import { CourtsDialog, GroupDialog, TieDialog } from './GamesDialogs';
import { GameSheets } from './GameSheets';
import type { GamesPlan } from './useGamesPlan';
import { describeBypassed } from './words';
import { bit, t } from '@/i18n/t';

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

interface GamesBoardProps extends Pick<PlannerProps, 'modality' | 'entrants' | 'canEdit' | 'onBack'> {
  games: GamesPlan;
  onRedraw: () => void;
}

type TabId = GameTab['id'];

/** A primeira página em que ainda falta jogar. Com tudo jogado, a final, ou o primeiro grupo. */
function getOpenPage({ id, pages }: GameTab) {
  const index = pages.findIndex(({ isDone }) => !isDone);
  return index >= 0 ? index : id === 'groups' ? 0 : pages.length - 1;
}

/** Os jogos em cima do desenho: tocar em quem joga e no lugar, ou arrastar. Cada mudança se salva sozinha. */
export function GamesBoard({ games, modality, entrants, canEdit, onBack, onRedraw }: GamesBoardProps) {
  const { rules, noun, editor, tournament, hand, isTeam, hasStarted, isOver, unplaced, ties } = games;
  const plan = games.plan!;
  const { family, place } = rules.sport;
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  const tabs = listTabs(games, isWide, setOpenGroup);
  const isTabDone = ({ pages }: GameTab) => pages.every(({ isDone }) => isDone);
  /** Só muda com o toque: um resultado que chega não troca a página de quem está montando */
  const [view, setView] = useState<{ tab: TabId; pages: Partial<Record<TabId, number>> }>(() => {
    const first = tabs.find(tab => !isTabDone(tab)) ?? tabs.at(-1)!;
    return { tab: first.id, pages: { [first.id]: getOpenPage(first) } };
  });
  const [dragged, setDragged] = useState<Seat | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  /** Nulo com a busca fechada */
  const [search, setSearch] = useState<string | null>(null);
  const [question, setQuestion] = useState<'courts' | 'redraw' | null>(null);
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  // A escolha entre as duas montagens fica embaixo da janela
  if (editor.conflict && question) setQuestion(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: TOUCH }));

  const tab = tabs.find(({ id }) => id === view.tab) ?? tabs[0];
  const pageIndex = Math.min(view.pages[tab.id] ?? 0, tab.pages.length - 1);
  const page = tab.pages[pageIndex];
  const openPage = (id: TabId, index: number) => setView({ tab: id, pages: { ...view.pages, [id]: index } });

  /** A primeira página em que a pessoa ainda joga, na aba que está aberta ou na outra */
  const findPage = (id: string) => {
    const places = [tab, ...tabs.filter(other => other !== tab)].flatMap(({ id: tabId, pages }) =>
      pages.map(({ ids, isDone }, index) => ({ tabId, index, isDone, isThere: ids.includes(id) }))).filter(({ isThere }) => isThere);
    return places.find(({ isDone }) => !isDone) ?? places[0];
  };
  const describeEntrant = (id: string) => {
    if (unplaced.some(other => other.id === id)) return t`Sem ${noun.one}`;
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
    <div className="relative lg:w-80 lg:shrink-0">
      <SearchInput label={isTeam ? t('Achar uma equipe') : t('Achar pelo nome ou número')} value={search ?? ''} onChange={setSearch} />
      {search?.trim() && (
        <div className="pt-2 lg:absolute lg:inset-x-0 lg:top-full lg:z-30 lg:mt-1 lg:rounded-xl lg:border lg:bg-card lg:p-2 lg:shadow-lg">
          {matches.length === 0 && <p className="py-3 text-center">{t('Ninguém com este nome ou número nesta prova.')}</p>}
          <ChoiceList label={t('Encontrados')} value={null} choices={matches.slice(0, 6).map(({ id, name }) => ({ value: id, label: name, hint: describeEntrant(id) }))} onPick={goTo} />
        </div>
      )}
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
  const everyone = isTeam ? t('Toda equipe tem') : t('Todo mundo tem');
  const benchLimit = showsAll ? Infinity : BENCH_SIZE;
  /** Quem já chegou à vaga: a pergunta diz o mesmo nome que está na placa */
  const inHand = tournament.games.find(({ number }) => number === hand?.heat)?.sides.find(({ slot }) => slot === hand?.id)?.id;
  const benchPeople = unplaced.filter(({ id }, index) => index < benchLimit || hand?.id === id);
  const benchWord = isGrouped && family !== 'court' ? t('grupo') : noun.one;
  // No computador, enquanto dá para tirar alguém, a faixa fica sempre no alto: se aparecesse só com alguém na mão, o desenho andaria
  const bench = canEdit && (unplaced.length > 0 || games.takeOut || (isWide && isGrouped && !hasStarted)) && (
    <Bench
      title={unplaced.length > 0 ? t`Sem ${benchWord} (${unplaced.length})` : `${everyone} ${benchWord}`}
      people={benchPeople.map(({ id }) => ({ ...games.toEntrantPiece(id), id }))}
      pose="stand"
      dropLabel={family === 'court' ? t`Tirar dos ${noun.many}` : t('Tirar do grupo')}
      onDrop={games.takeOut}
      more={benchPeople.length < unplaced.length ? { label: t`Ver mais ${unplaced.length - benchPeople.length}`, onClick: () => setShowsAll(true) } : undefined}
    />
  );
  const ask = (
    <PlanAsk
      question={!hand ? null
        : hand.id === undefined ? [t('Quem vai para'), t`o ${games.describeGroup(hand.heat!)}?`]
        : games.isHandHeld ? [t`Já ${getGameVerb(rules).did}: só troca`, t`de lado ${noun.isMasculine ? bit`no` : bit`na`} ${noun.one} ${hand.heat}.`]
        : [t('Para onde vai'), `${toSentence(games.getCall(inHand ?? hand.id))}?`]}
      text={editor.lastText ?? (isOver ? t`${noun.isMasculine ? bit`Todos os` : bit`Todas as`} ${noun.many} já têm resultado.` : t`Toque em uma ${isTeam ? bit`equipe` : bit`pessoa`} e depois no lugar dela.`)}
      status={editor.status}
      onRetry={editor.retry}
      onCancel={games.drop}
      onUndo={games.undo}
    />
  );
  const summary = [
    countEntrants(entrants.length - unplaced.length, isTeam),
    isGrouped && plan.groups!.length > 1 && countNoun(plan.groups!.length, { one: t('grupo'), many: t('grupos') }),
    t`${countNoun(tournament.games.length, noun)} em ${countNoun(plan.size / 2, place)}`,
  ].filter(Boolean).join(', ').replace(/(\d) /g, '$1\u00a0');
  const advice = games.hasGone && !games.takeOutGone
    ? unplaced.length > 0 ? t('Toque em quem chegou e depois em quem saiu da prova. Um entra no lugar do outro, e nada mais muda.')
      : hasStarted ? t`Quem saiu da prova perde por W.O. o que falta. O juiz marca na hora ${ofNoun(noun)}.`
      : t('Quem saiu da prova ainda está na chave. Sorteie tudo de novo ou deixe assim: o adversário passa por W.O.')
    : unplaced.length > 0 && !games.fillMissing && !isOver && (hasStarted
      ? t`${toSentence(noun.many)} já com resultado: quem chegou agora só entra no lugar de quem não vem mais. Toque em quem chegou e depois em quem vai sair.`
      : t`Para dar ${noun.one} a quem falta, sorteie tudo de novo.`);
  /** Só a organização resolve: aqui ela fica sabendo em qual jogo, e embaixo dele lê as duas versões */
  const doubts = tournament.games.flatMap(({ number, conflicts, bypassed }) => [
    conflicts.length > 0 && t`${number}: dois juízes marcaram diferente. Combine com eles qual vale.`,
    bypassed.length > 0 && t`${number}. ${describeBypassed(games, bypassed)}. Para refazer, o juiz apaga o resultado.`,
  ]).filter(Boolean);
  const notices = canEdit && (
    <>
      {doubts.length > 0 && <Notice>{doubts.map(doubt => <p key={doubt}>{toSentence(noun.one)} {doubt}</p>)}</Notice>}
      {ties.length > 0 && (
        <Notice>
          <p>{t`Empate que a conta não separou. Falta dizer quem passa em ${describeOpenSlot(rules, ties[0].slot)}.`}</p>
          <Button size="sm" className="min-h-11 text-base" onClick={() => games.askTie(ties[0].slot)}>{t('Escolher quem passa')}</Button>
        </Notice>
      )}
      {family === 'fight' && !hasStarted && <Notice>{t('O sorteio não sabe o peso. Confira antes de mostrar.')}</Notice>}
      {advice && <Notice>{advice}</Notice>}
    </>
  );
  /** Com alguém na mão, um aviso que entra ou sai espera: o desenho andaria debaixo do dedo */
  const shownNotices = useRef<ReactNode>(null);
  if (!hand) shownNotices.current = notices;
  const actions = (
    <div className="grid gap-2 lg:flex lg:flex-wrap lg:justify-end">
      {games.fillMissing && !hand && (
        <Button variant="outline" className="border-primary text-base text-primary lg:text-sm" onClick={games.fillMissing}>
          <Shuffle className="mr-2 h-4 w-4 shrink-0" />
          {t('Colocar quem falta')}
        </Button>
      )}
      {games.takeOutGone && (
        <Button variant="outline" className="border-primary text-base text-primary lg:text-sm" onClick={games.takeOutGone}>
          <UserMinus className="mr-2 h-4 w-4 shrink-0" />
          {t('Tirar quem saiu da prova')}
        </Button>
      )}
      {/* Antes de escolher qual montagem fica, a folha podia sair com a que não vale */}
      {!editor.conflict && (
        <Button variant="outline" onClick={() => setPrintedAt(new Date())}>
          <Printer className="mr-2 h-4 w-4" />
          {family === 'court' ? t('Imprimir a folha') : t('Imprimir as folhas')}
        </Button>
      )}
      {canEdit && !isOver && <Button variant={isWide ? 'outline' : 'ghost'} onClick={() => setQuestion('courts')}>{t`${countNoun(plan.size / 2, place)}: mudar`}</Button>}
      {canEdit && !hasStarted && (
        <Button
          variant={isWide ? 'outline' : 'ghost'}
          onClick={() => {
            if (plan.isDraft) return onRedraw();
            // Ao fechar, a janela devolve a rolagem de quando abriu: com ela no meio, as perguntas começariam sem o título
            window.scrollTo(0, 0);
            setQuestion('redraw');
          }}
        >
          {t('Sortear tudo de novo')}
        </Button>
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
      <button type="button" aria-label={t('Anteriores')} disabled={pageIndex === 0} onClick={() => step(-1)}><ChevronLeft aria-hidden /></button>
      <p aria-live="polite">{page.label}</p>
      <button type="button" aria-label={t('Próximos')} disabled={pageIndex === tab.pages.length - 1} onClick={() => step(1)}><ChevronRight aria-hidden /></button>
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
        games.hold(seat);
        setDragged(seat);
      }}
      onDragEnd={dragEnd}
      onDragCancel={() => { setDragged(null); games.drop(); }}
    >
      <div className="mx-auto max-w-xl space-y-3 lg:max-w-none">
        <PlanHeader modality={modality} onBack={onBack}>
          {isWide ? actions : entrants.length >= SEARCH_FROM && (
            <Button variant="outline" aria-expanded={search !== null} onClick={() => setSearch(search === null ? '' : null)}>
              {search === null ? <Search className="mr-2 h-4 w-4" /> : <X className="mr-2 h-4 w-4" />}
              {search === null ? t('Achar') : t('Fechar')}
            </Button>
          )}
        </PlanHeader>
        {editor.conflict && (
          <PlanConflict conflict={editor.conflict} describe={id => games.byId.has(id) && <><strong>{games.getName(id)}:</strong> {describeEntrant(id)}</>} />
        )}
        {!isWide && finder}
        {(isWide || !search?.trim()) && (
          <>
            <div className="flex items-center justify-between gap-6">
              <p className="text-balance text-gray-700">{summary}</p>
              {isWide && finder}
            </div>
            {shownNotices.current}
            {canEdit && ask}
            <div {...room}>
              {tabs.length > 1 && (
                <PlanTabs surface="games" label={t('O que ver')}>
                  {tabs.map(other => <PlanTab key={other.id} id={other.id} label={other.label} isShown={other === tab} isFull={isTabDone(other)} onClick={() => openPage(other.id, view.pages[other.id] ?? getOpenPage(other))} />)}
                </PlanTabs>
              )}
              <div className="games-hall">
                {isWide && bench}
                {pager}
                {page.draw()}
                {!isWide && bench}
              </div>
            </div>
            {!isWide && actions}
          </>
        )}
      </div>

      {canEdit && plan.isDraft && (
        <div className="mx-auto mt-4 max-w-xl lg:max-w-none">
          <ActionBar>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-sm">{t('Por enquanto, só a organização e os juízes veem.')}</p>
              <Button size="lg" className="flex-1 text-base sm:flex-none" onClick={editor.show}>{t('Mostrar aos atletas')}</Button>
            </div>
          </ActionBar>
        </div>
      )}

      <DragOverlay dropAnimation={null} modifiers={[snapCenterToCursor]} style={{ pointerEvents: 'none' }}>
        {dragged?.id !== undefined && (
          <div className="board-drag games-drag is-selected">
            <Piece name={toSentence(games.getCall(dragged.id))} color={games.getColor(dragged.id)} figure={<Figure pose="stand" isWoman={games.byId.get(dragged.id)?.isWoman} />} hole={null} />
          </div>
        )}
      </DragOverlay>

      {printedAt && <GameSheets key={printedAt.getTime()} games={games} title={getModalityLabel(modality)} printedAt={printedAt} />}
      {question === 'courts' && <CourtsDialog games={games} count={entrants.length - unplaced.length} onClose={() => setQuestion(null)} />}
      <TieDialog games={games} />
      {openGroup !== null && plan.groups?.[openGroup] && <GroupDialog games={games} group={openGroup} title={getGroupTitle(games, openGroup)} onClose={() => setOpenGroup(null)} />}
      {question === 'redraw' && (
        <ConfirmDialog
          title={t('Sortear tudo de novo?')}
          description={t('Os atletas já veem onde competem. Quase todo mundo muda de lugar, e as folhas impressas deixam de valer. Se a prova já começou, não sorteie.')}
          confirmLabel={t('Sortear de novo')}
          destructive
          onConfirm={onRedraw}
          onClose={() => setQuestion(null)}
        />
      )}
    </DndContext>
  );
}
