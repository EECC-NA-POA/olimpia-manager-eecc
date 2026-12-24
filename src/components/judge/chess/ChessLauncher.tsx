import { type ReactNode, useState } from 'react';
import { useNamesPerPage } from '@/components/venue/ChessRound';
import {
  type AthleteChanges, canJoin, findSavedName, type Game, getFormat, getNextRound, getTournamentFormat, getTurn, isRoundConfirmed, isRoundDone, listPeople,
  type Outcome, readTournament, type Round, swapPeople, toAbsentChanges, toConfirmedChanges, toFinalChanges, toLaunchedChanges, toPublishedChanges, type Tournament,
} from '@/lib/boardGames';
import { getTableName } from '@/lib/chessTables';
import { getRunners, readHeatPlan } from '@/lib/heats';
import { abbreviateName } from '@/lib/names';
import type { ChessVenue } from '@/lib/venues';
import { useBackButton } from '@/hooks/useBackButton';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import type { LauncherProps } from '../launchers';
import { LastSaved } from '../LastSaved';
import { LauncherShell } from '../LauncherShell';
import { Attendance } from './Attendance';
import { CheckRound, findUnchecked } from './CheckRound';
import { createDraft, type Draft, getDraftKey, readDraft, reopenRound, writeDraft } from './draft';
import { NextRound } from './NextRound';
import { type Desk, describeOutcome, Hint } from './parts';
import { type HallView, Playing } from './Playing';
import { Standings } from './Standings';
import { TableResult } from './TableResult';
import type { useLaunch } from './useLaunch';
import type { useTournament } from './useTournament';
import { t } from '@/i18n/t';

/** Sem nenhuma, o que a disputa pede agora: jogar, montar a próxima rodada ou encerrar */
export type View =
  | { name: 'round'; round: number }
  | { name: 'table'; round: number; board: number; from: 'round' | 'check' }
  | { name: 'check'; page: number };

interface ChessLauncherProps extends LauncherProps, ReturnType<typeof useTournament> {
  venue: ChessVenue;
  launch: ReturnType<typeof useLaunch<View>>;
}

const findPlaying = (games: Game[], after = 0) => games.find(({ board, outcome }) => board > after && outcome === null);
/** Passando do papel, a rodada já abre na primeira mesa que falta */
export function findFirstTable({ rounds }: Tournament): View | null {
  const game = rounds.length > 0 && findPlaying(rounds.at(-1)!.games);
  return game ? { name: 'table', round: rounds.length, board: game.board, from: 'round' } : null;
}

/** O torneio no celular do juiz: quem veio, quem ganhou em cada mesa, conferir e a rodada seguinte já montada */
export function ChessLauncher({ judgeId, modality, context: { modelId, modelFields }, entrants, canEdit, tournament, settings, resultKey, hasClosed, closedKey, view, venue, launch }: ChessLauncherProps) {
  const queue = useScoreQueue();
  const { rounds } = tournament;
  const current = rounds.at(-1);
  const [isTakingOver, setIsTakingOver] = useState(false);
  const [isReopened, setIsReopened] = useState(false);
  /** Encerrou antes da última rodada e quer jogar mais uma */
  const [isContinuing, setIsContinuing] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [hall, setHall] = useState<HallView>({ board: null, hasNames: false });
  const namesPerPage = useNamesPerPage();
  const chosen = launch.view;
  /** Passar do papel: depois de cada mesa já abre a próxima */
  const byPaper = launch.mode === 'papel';
  const [last, setLast] = useState<{ round: number; board: number; text: string; undo: Outcome | null } | null>(null);
  const draftKey = getDraftKey(judgeId, modality.id);
  const [savedDraft, setSavedDraft] = useState(() => readDraft(draftKey));

  const isInCharge = !current || current.judgeId === judgeId || isTakingOver;
  /** A que está sendo montada: a próxima ou, mudando os pares, a de agora */
  const nextNumber = isReopened ? rounds.length : rounds.length + 1;
  const base = isReopened ? readTournament(view, rounds.length - 1) : tournament;
  const draft = savedDraft?.round === nextNumber ? savedDraft : createDraft(nextNumber);
  const saveDraft = (next: Draft) => {
    writeDraft(draftKey, next);
    setSavedDraft(next);
  };
  const changeDraft = (change: Partial<Draft>) => saveDraft({ ...draft, ...change });
  const leaveDraft = () => { setIsReopened(false); setIsContinuing(false); };
  useBackButton(isReopened || isContinuing ? 1 : 0, leaveDraft);
  const takeOver = () => { ignoreSecondTap(); setIsTakingOver(true); };

  const people = new Map(entrants.map(entrant => [entrant.id, entrant]));
  // Quem saiu da modalidade no meio da disputa continua na mesa
  tournament.players.filter(({ id }) => !people.has(id)).forEach(({ id }) => {
    const name = findSavedName(view, tournament, id);
    if (name) people.set(id, { id, name, branchId: null, branchName: '', isWoman: false });
  });
  const getName = (id: string) => people.get(id)?.name ?? t('Nome não carregado');
  const desk: Desk = { venue, boards: settings.boards, tournament, people, getName, isInCharge };

  const send = (list: AthleteChanges[]) => queue.add(list.map(({ athleteId, changes }) => ({ modalityId: modality.id, modelId, fields: [], athleteId, teamId: null, changes, seen: {} })));
  const publish = (round: Round, count: number, absent: string[] = []) => {
    send([
      ...toAbsentChanges(absent),
      ...toPublishedChanges(nextNumber, round, {
        boards: settings.boards,
        rounds: count,
        judgeId,
        now: new Date().toISOString(),
        previous: isReopened ? current : undefined,
        closedKey,
        players: tournament.players.map(({ id }) => id),
        getPerson: id => ({ value: Number(people.get(id)?.number) || 0, text: abbreviateName(getName(id)) }),
      }),
    ]);
    leaveDraft();
    setLast(null);
    if (byPaper && round.games.length > 0) launch.open({ name: 'table', round: nextNumber, board: round.games[0].board, from: 'round' });
  };
  const record = (round: number, board: number, outcome: Outcome | null) => {
    const game = rounds[round - 1]?.games.find(game => game.board === board);
    if (!game) return;
    send(toLaunchedChanges(round, rounds[round - 1], game, outcome, { judgeId, isInCharge, now: new Date().toISOString(), closedKey }));
    // Os pontos mudaram: as trocas feitas à mão na próxima rodada eram para outros pares
    if (draft.swaps.length > 0) changeDraft({ swaps: [] });
  };
  const finish = () => { send(toFinalChanges(tournament, resultKey)); setIsContinuing(false); };

  const show = (screen: string, description: string, content: ReactNode) => (
    // Cada tela traz o seu título grande: o da janela fica só para quem ouve a tela
    <LauncherShell size="xl" isTall title={getModalityLabel(modality)} description={description} screen={screen} header={<></>} onClose={launch.close}>{content}</LauncherShell>
  );
  const lastSaved = last && (
    <LastSaved
      name={t`Mesa ${getTurn(last.board, settings.boards).table}`}
      text={last.text}
      keepName
      onUndo={() => { record(last.round, last.board, last.undo); setLast(null); }}
    />
  );

  if (!current || (isReopened && rounds.length === 1)) {
    return show(draft.isArranged ? 'arrumadas' : 'presenca', t('Quem veio para a rodada 1'), (
      <Attendance
        desk={desk}
        seated={isReopened ? [] : getRunners(readHeatPlan(modelFields), [], entrants.map(({ id }) => id))}
        draft={draft}
        onChange={changeDraft}
        getRounds={count => getFormat(count, settings).rounds}
        onStart={publish}
        onGiveUp={absent => { send(toAbsentChanges(absent)); launch.close(); }}
        onBack={isReopened ? leaveDraft : undefined}
      />
    ));
  }

  const format = getTournamentFormat(tournament, settings);
  const isConfirmed = isRoundConfirmed(current);
  const openTable = chosen?.name === 'table' ? rounds[chosen.round - 1]?.games.find(({ board }) => board === chosen.board) : undefined;
  if (chosen?.name === 'table' && openTable) {
    const { round, board, from } = chosen;
    const { games } = rounds[round - 1];
    const following = byPaper && from === 'round' ? findPlaying(games, board) : undefined;
    const goOn = () => { if (following) launch.change({ ...chosen, board: following.board }); else launch.back(); };
    return show(`mesa ${round} ${board}`, t('Quem ganhou nesta mesa'), (
      <TableResult
        key={`${round}-${board}`}
        desk={desk}
        name={getTableName(board, settings.boards, games)}
        game={openTable}
        canErase={openTable.judgeIds.length === 1 && openTable.judgeIds[0] === judgeId}
        notice={lastSaved}
        onTakeOver={takeOver}
        onBack={launch.back}
        onPick={outcome => {
          record(round, board, outcome);
          const wasMine = openTable.judgeIds.includes(judgeId) && !openTable.hasConflict;
          setLast({ round, board, text: describeOutcome(openTable, outcome, getName), undo: wasMine ? openTable.outcome : null });
        }}
        onDone={goOn}
        onSkip={byPaper && from === 'round' ? goOn : undefined}
      />
    ));
  }

  /** Cancelou a inscrição no meio da disputa: só entra na próxima se o juiz chamar */
  const left = tournament.players.map(({ id }) => id).filter(id => !entrants.some(entrant => entrant.id === id) && !draft.added.includes(id));
  const findNextRound = () => draft.pairs ?? getNextRound(base, settings, { ...draft, removed: [...draft.removed, ...left] });
  if (chosen?.name === 'check' && !isConfirmed) {
    const isLast = !findNextRound();
    return show(`conferir ${chosen.page}`, t('Conferir a rodada'), (
      <CheckRound
        desk={desk}
        round={current}
        number={rounds.length}
        rounds={format.rounds}
        page={chosen.page}
        onPage={page => launch.change({ name: 'check', page })}
        checked={checked}
        onCheck={signature => setChecked([...checked, signature])}
        onOpen={board => launch.open({ name: 'table', round: rounds.length, board, from: 'check' })}
        onBack={launch.back}
        isLast={isLast}
        onConfirm={() => {
          send(toConfirmedChanges(rounds.length, current, { judgeId, now: new Date().toISOString() }));
          if (isLast) finish();
          setLast(null);
          launch.reset();
        }}
      />
    ));
  }

  /** Uma que já passou, ou a de agora depois de conferida */
  const isLookingBack = chosen?.name === 'round' && (chosen.round < rounds.length || (isConfirmed && (isInCharge || hasClosed)));
  if (isLookingBack || (!isConfirmed && !isReopened) || (!isInCharge && !hasClosed)) {
    const number = isLookingBack ? chosen.round : rounds.length;
    const hint = !isLookingBack ? isRoundDone(current) ? t('Tocou errado? Toque na mesa e corrija.') : t('Acabou uma partida? Toque na mesa.')
      : number < rounds.length ? t`Corrigir aqui muda os pontos. A rodada ${rounds.length} não muda.`
      : hasClosed ? t('Se corrigir, é preciso encerrar de novo.')
      : t('Corrigir aqui refaz os pares da próxima rodada.');
    return show(`salao ${number}`, t`Rodada ${number}`, (
      <Playing
        key={number}
        desk={desk}
        number={number}
        rounds={format.rounds}
        notice={lastSaved ?? <Hint>{hint}</Hint>}
        hall={hall}
        onOpen={(board, hasNames) => { setHall({ board, hasNames }); launch.open({ name: 'table', round: number, board, from: 'round' }); }}
        onChooseRound={round => {
          if (round === rounds.length && !isConfirmed) launch.reset();
          else if (isLookingBack) launch.change({ name: 'round', round });
          else launch.open({ name: 'round', round });
        }}
        onCheck={() => launch.open({ name: 'check', page: findUnchecked(current, rounds.length, settings.boards, namesPerPage, checked) })}
        onTakeOver={takeOver}
        onReopen={() => {
          saveDraft(reopenRound(rounds.length, current, readTournament(view, rounds.length - 1)));
          setIsReopened(true);
        }}
        onLeave={isLookingBack ? launch.back : undefined}
      />
    ));
  }

  const nextRound = findNextRound();
  if (nextRound && (!hasClosed || isContinuing)) {
    // Uma correção de outro juiz pode ter tirado da rodada alguém que já tinha sido trocado
    const inside = listPeople(nextRound);
    const round = draft.swaps.filter(ids => ids.every(id => inside.includes(id))).reduce((pairs, [a, b]) => swapPeople(pairs, a, b), nextRound);
    return show(`montar ${nextNumber}`, t`Os pares da rodada ${nextNumber}`, (
      <NextRound
        desk={{ ...desk, tournament: base }}
        number={nextNumber}
        round={round}
        draft={draft}
        left={left}
        canAdd={canJoin(base, settings)}
        onChange={changeDraft}
        onBack={isReopened || isContinuing ? leaveDraft : () => launch.open({ name: 'round', round: rounds.length })}
        onStop={finish}
        onPublish={() => publish(round, format.rounds)}
      />
    ));
  }
  return show(hasClosed ? 'acabou' : 'encerrar', t('Quem ficou na frente'), (
    <Standings
      desk={desk}
      isRoundRobin={format.isRoundRobin}
      canEdit={canEdit}
      hasClosed={hasClosed}
      canContinue={hasClosed && !!nextRound}
      onFinish={finish}
      onCorrect={() => launch.open({ name: 'round', round: rounds.length })}
      onContinue={() => setIsContinuing(true)}
    />
  ));
}
