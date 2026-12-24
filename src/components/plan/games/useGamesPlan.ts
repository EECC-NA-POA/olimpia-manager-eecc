import { useMemo, useState } from 'react';
import type { CourtSide } from '@/components/venue/CourtBoard';
import { getPairColors, SUITS } from '@/components/venue/courts';
import { getTeamColors, type PieceData } from '@/components/venue/Piece';
import { usePlanEditor } from '@/hooks/usePlanEditor';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { describeOpenSlot } from '@/lib/gameText';
import {
  changeCourts, type DrawChoice, drawGames, fillSlot, findGroup, type GameSide, getGroupLetter, getPendingGames, getTournament, hasPlayed, isNamedPair, isPending, listGames, listOpenGroups,
  moveToGroup, parseSlot, readGames, readSeats, replaceEntrant, swapEntrants, swapSides, type TournamentGame,
} from '@/lib/games';
import { toFinalScore } from '@/lib/gameText';
import { isWomenOnly } from '@/lib/gender';
import { type HeatPlan, isSameSeat, readHeatPlan, type Seat } from '@/lib/heats';
import { getFirstName } from '@/lib/names';
import { getHeatSpot } from '@/lib/planMerge';
import { countEntrants, countNoun, getGameNoun, toSentence } from '@/lib/planText';
import { readGameRules } from '@/lib/sports';
import type { PlannerProps } from '../board';
import { nameEntrants } from './words';
import { bit, t, tAs } from '@/i18n/t';

/** Em duas linhas, "Santa / Maria A" e "1º do / grupo A": a letra ou o número do fim nunca fica sozinho */
const keepEnd = (name: string) => name.replace(/(^|\s)(\S{1,8}) (\S{1,3})$/, '$1$2\u00a0$3');

/**
 * O lugar na mão. Em um jogo, `heat` é o número dele e `lane` diz o lado. Quem é visto no grupo ou na
 * espera não está em nenhum jogo em especial. Sem `id`, é a cadeira livre do grupo `heat`.
 */
const toLoose = (id: string): Seat => ({ id, heat: null, lane: null });

/** A vaga por decidir ou quem a tomou por escolha da organização, com os que podem ficar com ela */
interface Tie {
  slot: string;
  tied: string[];
}

/** O plano dos jogos, os resultados e quem está na mão. Cada toque muda o torneio inteiro e se salva sozinho. */
export function useGamesPlan({ eventId, modality, modelId, fields, entrants, scores, canEdit: isOpen }: PlannerProps) {
  const rules = useMemo(() => readGameRules(fields)!, [fields]);
  const editor = usePlanEditor({ eventId, modelId, saved: useMemo(() => readHeatPlan(fields), [fields]), getSpot: getHeatSpot, canEdit: isOpen });
  // Antes de mexer, a pessoa escolhe qual das duas montagens vale
  const canEdit = isOpen && !editor.conflict;
  const [picked, setPicked] = useState<Seat | null>(null);
  /** A vaga da pergunta aberta */
  const [askedSlot, askTie] = useState<string | null>(null);
  // Desfeito o primeiro sorteio, não há montagem nenhuma: voltam as perguntas
  const plan = editor.plan?.places.length ? editor.plan : null;
  const { family, place } = rules.sport;
  const isTeam = entrants.some(({ members }) => members);
  // Na mista fica vazio, e o desenho põe mulheres e homens em quadra
  const isWoman = isWomenOnly(modality.categoria);
  const noun = getGameNoun(rules);

  const { tournament, played } = useMemo(() => {
    const games = readGames(rules, scores, entrants);
    return { tournament: getTournament(rules, plan, games, readSeats(scores)), played: new Set(games.map(({ number }) => number)) };
  }, [rules, plan, scores, entrants]);
  const byId = useMemo(() => new Map(entrants.map(entrant => [entrant.id, entrant])), [entrants]);
  const labels = useMemo(() => nameEntrants(rules, entrants), [rules, entrants]);
  const getBranchColor = useMemo(() => getTeamColors(entrants.map(({ branchName }) => branchName)), [entrants]);

  const hasStarted = !!plan && plan.places.some(({ heat }) => played.has(heat));
  const isOver = hasStarted && !tournament.games.some(isPending);
  /** Desfazer não mexe em quem jogou o que, de lá para cá, ganhou resultado */
  const canUndo = () => {
    const before = listGames(editor.previous?.places ?? []);
    return tournament.games.every(({ number, slots, result }) => {
      const old = before.find(game => game.number === number)?.slots;
      return !result || (!!old && (old.join() === slots.join() || old.every(id => result.ids.includes(id))));
    });
  };
  const placed = new Set(plan ? [...plan.places.map(({ id }) => id), ...(plan.groups ?? []).flat()] : []);
  const isOut = (id: string) => !placed.has(id);
  const unplaced = entrants.filter(({ id }) => isOut(id));
  /** Estão no sorteio e não estão mais na prova */
  const gone = [...placed].filter(id => !parseSlot(id) && !byId.has(id));
  const openGroups = plan ? listOpenGroups(rules, plan, played) : [];

  const getName = (id: string) => byId.get(id)?.name ?? t('Quem saiu da prova');
  /** Na placa */
  const getLabel = (id: string) => keepEnd(labels.get(id) ?? (parseSlot(id) ? describeOpenSlot(rules, id) : t('Saiu da prova')));
  /** Como chamar em uma frase: o primeiro nome ou, quando ele se repete, o da placa */
  const getCall = (id: string) => {
    const entrant = byId.get(id);
    if (gone.includes(id)) return t('quem saiu da prova');
    if (!entrant || entrant.members) return getLabel(id);
    const first = getFirstName(entrant.name);
    return entrants.some(other => other.id !== id && getFirstName(other.name) === first) ? getLabel(id) : first;
  };
  /** "Ana entrou" ou, na dupla chamada pelos nomes, "Ana L. e Bia R. entraram" */
  const isPair = (id: string) => { const entrant = byId.get(id); return !!entrant && isNamedPair(rules, entrant); };
  const enter = (id: string) => t`${getCall(id)} ${isPair(id) ? bit`entraram` : bit`entrou`}`;
  const getColor = (id: string) => getBranchColor(byId.get(id)?.branchName ?? '');

  /** Em um jogo, quem já jogou em outro ainda troca de lado */
  const isLocked = ({ id, heat }: Seat) => !canEdit || isOver || (id !== undefined && !isOut(id) && (heat === null ? hasPlayed(plan!, id, played) : played.has(heat)));
  /** A escolha some se, enquanto isso, alguém mudou o sorteio ou lançou o jogo */
  const isStillThere = ({ id, heat }: Seat) => id === undefined ? openGroups.includes(heat!)
    : heat === null ? byId.has(id) || placed.has(id) : plan!.places.some(other => other.id === id && other.heat === heat);
  const hand = picked && isStillThere(picked) && !isLocked(picked) ? picked : null;
  const isInSameGame = (a: Seat, b: Seat) => a.heat !== null && a.heat === b.heat;
  /** Já jogou e está na mão: só dá para trocar de lado neste jogo */
  const isHandHeld = !!hand?.id && !isOut(hand.id) && hasPlayed(plan!, hand.id, played);

  const canEnter = (id: string, group: number) =>
    openGroups.includes(group) && !parseSlot(id) && !plan!.groups![group].includes(id) && (isOut(id) || !hasStarted);
  /** Os dois saem do mesmo grupo. Só se cruzam de novo mais para a frente, e nunca de cara. */
  const isRematch = (a: string, b: string) =>
    findGroup(plan!.groups?.map((ids, group) => [...ids, `${getGroupLetter(group)}1`, `${getGroupLetter(group)}2`]), [a, b]) >= 0;
  /** Vaga só troca com vaga, e a de quem vence um jogo, só na mesma fase: assim nenhum jogo depende dele mesmo */
  const canSwap = (a: string, b: string) => {
    if (a === b || (isOut(a) && isOut(b))) return false;
    if (isOut(a) || isOut(b)) {
      const leaving = isOut(a) ? b : a;
      return !parseSlot(leaving) && getPendingGames(tournament, leaving).some(({ slots }) => slots.includes(leaving));
    }
    if (hasPlayed(plan!, a, played) || hasPlayed(plan!, b, played)) return false;
    const [first, second] = [parseSlot(a), parseSlot(b)];
    if (!first && !second) return true;
    const [here, there] = [a, b].map(id => tournament.games.find(({ slots }) => slots.includes(id)));
    if (!here || !there || (first?.type === 'game' || second?.type === 'game' ? here.phase !== there.phase : !first || !second)) return false;
    return !isRematch(a, there.slots[1 - there.slots.indexOf(b)]) && !isRematch(b, here.slots[1 - here.slots.indexOf(a)]);
  };
  const canGo = (from: Seat, to: Seat): boolean => {
    if (from.id === undefined) return to.id !== undefined && canGo(to, from);
    if (to.id === undefined) return canEnter(from.id, to.heat!);
    return from.id !== to.id && (isInSameGame(from, to) || canSwap(from.id, to.id));
  };

  const save = (next: HeatPlan, message: string) => {
    editor.change(next, toSentence(message));
    setPicked(null);
  };
  const describeGroup = (group: number) => t`grupo ${getGroupLetter(group)}`;

  const go = (from: Seat, to: Seat): void => {
    if (from.id === undefined) return go(to, from);
    const name = getCall(from.id);
    if (to.id === undefined) return save(moveToGroup(rules, plan!, from.id, to.heat!, played), t`${enter(from.id)} no ${describeGroup(to.heat!)}.`);
    const other = getCall(to.id);
    if (isInSameGame(from, to)) return save(swapSides(plan!, to.heat!), t`${name} e ${other} trocaram de lado ${noun.isMasculine ? bit`no` : bit`na`} ${noun.one} ${to.heat}.`);
    if (isOut(from.id) || isOut(to.id)) {
      const [arriving, leaving] = isOut(from.id) ? [from.id, to.id] : [to.id, from.id];
      const message = hasPlayed(plan!, leaving, played) ? t`${getCall(arriving)} ${isPair(arriving) ? bit`fazem` : bit`faz`} os ${noun.many} que faltam de` : t`${enter(arriving)} no lugar de`;
      return save(replaceEntrant(plan!, leaving, arriving, played), `${message} ${getCall(leaving)}.`);
    }
    const isInSameGroup = plan!.groups?.some(group => group.includes(from.id!) && group.includes(to.id!));
    save(swapEntrants(plan!, from.id, to.id), t`${name} e ${other} trocaram ${family === 'court' && !parseSlot(from.id) ? bit`de ${noun.many}` : from.heat === null ? isInSameGroup ? bit`de lugar` : bit`de grupo` : bit`de ${noun.one}`}.`);
  };

  const pick = (seat: Seat) => {
    // Quem toca duas vezes seguidas pegaria e largaria a mesma pessoa
    ignoreSecondTap();
    if (hand && isSameSeat(hand, seat)) setPicked(null);
    else if (hand && canGo(hand, seat)) go(hand, seat);
    else setPicked(seat);
  };

  /** A peça com o que o toque nela faz agora */
  const toLivePiece = (seat: Seat, piece: PieceData): PieceData => {
    // Quem já jogou não sai do lugar, mas quem chegou pode assumir o que falta a ele
    if (isLocked(seat) && !(hand && canGo(hand, seat))) return piece;
    const live: PieceData = { ...piece, onPick: () => pick(seat), drag: seat };
    if (!hand) return live;
    if (seat.id !== undefined && seat.id === hand.id) return { ...live, tone: 'selected', action: t('Na sua mão') };
    if (isSameSeat(hand, seat)) return { ...live, tone: 'selected', action: t('Esperando alguém') };
    if (!canGo(hand, seat)) return live;
    if (hand.id === undefined) return { ...live, tone: 'target', action: t`Vai para o ${describeGroup(hand.heat!)}` };
    const action = seat.id === undefined ? t('Colocar aqui') : isInSameGame(hand, seat) ? t('Troca de lado')
      : isOut(hand.id) ? t`Dá o lugar para ${getCall(hand.id)}` : t`Troca com ${getCall(hand.id)}`;
    return { ...live, tone: 'target', action };
  };

  /** A cadeira livre aparece quando alguém pode sentar nela. De um grupo para outro, só onde já sobra espaço: a tela não pode andar com alguém na mão. */
  const getChair = (group: number): PieceData | null => {
    const seat: Seat = { heat: group, lane: null };
    const hasRoom = plan!.groups![group].length % 2 === 1 && !!hand?.id && canGo(hand, seat);
    return canEdit && openGroups.includes(group) && (unplaced.length > 0 || hasRoom) ? toLivePiece(seat, {}) : null;
  };

  const getPiece = (id: string): CourtSide => ({
    name: getLabel(id),
    detail: isTeam ? undefined : byId.get(id)?.branchName,
    color: getColor(id),
    isWoman: isTeam ? isWoman : byId.get(id)?.isWoman,
    people: byId.get(id)?.members?.length || 1,
    ...(!byId.has(id) && { tone: 'muted' }),
  });
  /** A pessoa ou a equipe, fora de um jogo: no grupo ou na espera */
  const toEntrantPiece = (id: string, look?: PieceData): PieceData => toLivePiece(toLoose(id), { ...getPiece(id), ...look });

  /** Os dois lados de um jogo: a vaga que já abriu mostra quem passou */
  const toSidePieces = (game: TournamentGame): [PieceData, PieceData] => {
    const { number, court, sides, result } = game;
    const colors = getPairColors(rules.venue, [byId.get(sides[0].id ?? ''), byId.get(sides[1].id ?? '')], getBranchColor);
    return sides.map((side: GameSide, index): PieceData => {
      const seat: Seat = { id: side.slot, heat: number, lane: court * 2 - 1 + index };
      const look: PieceData = side.id
        ? { ...getPiece(side.id), color: colors[index], detail: undefined }
        : { name: side.isEmpty ? t('Ninguém passou') : getLabel(side.slot), tone: 'muted' };
      if (!result) return toLivePiece(seat, look);
      return { ...look, ...(!rules.sport.moves && { result: String(toFinalScore(rules, result).score[index]) }), ...(result.winner === 1 - index && { tone: 'muted' as const }) };
    }) as [PieceData, PieceData];
  };

  /** O primeiro e o segundo do grupo, pela conta ou por escolha da organização. Nulo enquanto não se sabe. */
  const listPassers = (group: number): (string | null)[] => {
    const sides = tournament.games.filter(game => game.phase).flatMap(game => game.sides);
    if (sides.length === 0) return [];
    const chosen = tournament.tables[group].map(({ id }) => id).filter(id => sides.some(({ slot }) => slot === id));
    return [1, 2].map(position => {
      const side = sides.find(({ slot }) => slot === `${getGroupLetter(group)}${position}`);
      return side ? side.id : chosen.shift() ?? null;
    });
  };

  /** As vagas que a conta não resolveu */
  const ties: Tie[] = tournament.games.flatMap(({ sides }) => sides.flatMap(({ slot, tied }) => tied ? [{ slot, tied }] : [])).sort((a, b) => a.slot.localeCompare(b.slot));
  /** Em cada grupo, quem passou por escolha da organização e ainda pode dar o lugar a outro */
  const choices: Tie[][] = tournament.tables.map(rows => {
    const listChosen = (games: TournamentGame[]) => games.filter(({ phase }) => phase).flatMap(({ slots }) => slots).filter(slot => rows.some(({ id }) => id === slot));
    const chosen = listChosen(tournament.games);
    const tied = rows.filter(({ id, isOut }) => !isOut && !chosen.includes(id)).map(({ id }) => id);
    return canEdit && tied.length > 0 ? listChosen(tournament.games.filter(({ result }) => !result)).map(slot => ({ slot, tied })) : [];
  });
  const describePass = (slot: string, verb = t('passa')) => parseSlot(slot) ? tAs('colocação')`${verb} em ${describeOpenSlot(rules, slot)}` : t`${verb} no lugar de ${getCall(slot)}`;

  /** Com um jogo só, tirar alguém apagaria a montagem inteira */
  const canTakeOut = !!hand?.id && !isOut(hand.id) && !!plan?.groups && plan.places.length > 2 && !hasStarted && !parseSlot(hand.id);
  const takeOut = (ids: string[], message: string) => save(ids.reduce((next, id) => moveToGroup(rules, next, id, null, played), plan!), message);
  /** Cada um no menor grupo em que ainda cabe */
  const fillMissing = () => {
    const next = unplaced.reduce((current, { id }) => {
      const [group] = listOpenGroups(rules, current, played);
      return group === undefined ? current : moveToGroup(rules, current, id, group, played);
    }, plan!);
    save(next, unplaced.length === 1
      ? t`${enter(unplaced[0].id)} no ${describeGroup(next.groups!.findIndex(group => group.includes(unplaced[0].id)))}.`
      : t`${countEntrants(unplaced.length, isTeam)} entraram nos grupos.`);
  };
  const draw = (choice: DrawChoice) => save(
    { isDraft: true, ...plan, ...drawGames(rules, entrants, choice) },
    t`Pronto. Toque em uma ${isTeam ? bit`equipe` : bit`pessoa`} para mudar.`,
  );

  return {
    rules, noun, editor, canEdit, plan, tournament, hand, isTeam, isWoman, isHandHeld, hasStarted, isOver, unplaced, byId,
    getName, getLabel, getCall, isPair, getColor, describeGroup,
    pick, hold: setPicked, drop: () => setPicked(null),
    undo: editor.lastText && canUndo() ? editor.undo : undefined,
    toEntrantPiece, toSidePieces, getChair, listPassers,
    ties, choices, askTie, describePass,
    /** A pergunta aberta, com quem pode passar agora */
    tie: [...ties, ...choices.flat()].find(({ slot }) => slot === askedSlot),
    /** Na luta a cor é a da roupa: só dá para saber a dos dois que entram primeiro */
    getSuits: () => SUITS[rules.venue],
    getWins: (id: string) => tournament.games.filter(({ group, result }) => group >= 0 && result && result.winner !== null && result.ids[result.winner] === id).length,
    takeOut: canTakeOut ? () => takeOut([hand!.id!], t`${getCall(hand!.id!)} ${isPair(hand!.id!) ? bit`estão` : bit`está`} sem grupo.`) : undefined,
    /** Saiu da prova e ainda tem jogo por fazer */
    hasGone: gone.some(id => getPendingGames(tournament, id).length > 0),
    takeOutGone: canEdit && gone.length > 0 && plan?.groups && !hasStarted
      ? () => takeOut(gone, t`${toSentence(countEntrants(gone.length, isTeam))} ${gone.length === 1 ? bit`saiu` : bit`saíram`} dos grupos.`) : undefined,
    fillMissing: canEdit && unplaced.length > 0 && openGroups.length > 0 ? fillMissing : undefined,
    draw,
    setCourts: (courts: number) => save(changeCourts(rules, plan!, courts, played), t`Agora ${courts === 1 ? bit`é` : bit`são`} ${countNoun(courts, place)}.`),
    choose: (slot: string, id: string) => save(fillSlot(plan!, slot, id), `${getCall(id)} ${describePass(slot, isPair(id) ? t('passam') : t('passa'))}.`),
  };
}

export type GamesPlan = ReturnType<typeof useGamesPlan>;
