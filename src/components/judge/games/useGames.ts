import { useMemo } from 'react';
import type { CourtSide } from '@/components/venue/CourtBoard';
import { getPairColors } from '@/components/venue/courts';
import { getTeamColors } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { applyQueued, type Score } from '@/lib/api/scores';
import { describeResult, type Names } from '@/lib/gameText';
import {
  describeSlot, FIRST_EXTRA, type GameNote, getGameOf, getPlayerName, getTournament, isNamedPair, type PlayedGame, readGames, readSeats, toChanges, type Tournament, type TournamentGame,
} from '@/lib/games';
import { isWomenOnly } from '@/lib/gender';
import { readHeatPlan } from '@/lib/heats';
import { getLiveGame, type Touch } from '@/lib/liveGame';
import { keepTeamLetter, shortenName, trimMiddle } from '@/lib/names';
import type { GameRules } from '@/lib/sports';
import type { LauncherProps } from '../launchers';
import { type GameDraft, isStarted, listDrafts, STOPPED, writeDraft } from './gameDraft';
import type { Ids, OpenIds } from './useGameLaunch';
import { t } from '@/i18n/t';

/** Os jogos como estão agora, já com o que espera na fila deste aparelho, e o que as telas do juiz usam deles */
export function useGames({ judgeId, modality, context: { modelId, modelFields, scores }, entrants }: LauncherProps, rules: GameRules) {
  const { waiting, add } = useScoreQueue();
  const plan = useMemo(() => readHeatPlan(modelFields), [modelFields]);
  const view = useMemo(
    () => applyQueued(scores, judgeId, waiting.filter(({ modalityId }) => modalityId === modality.id)),
    [scores, judgeId, waiting, modality.id],
  );
  const read = (current: Score[]) => getTournament(rules, plan, readGames(rules, current, entrants), readSeats(current));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rules` sai de `modelFields`, que muda junto com `plan`
  const tournament = useMemo(() => read(view), [view, plan, entrants]);

  const people = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const getColor = getTeamColors(entrants.map(({ branchName }) => branchName));
  const teamFigure = isWomenOnly(modality.categoria);

  /** Curto, para as frases. O fim de "Vôlei A" e "Ana L." não cai sozinho na linha de baixo. */
  const toShort = (entrant: Entrant) => keepTeamLetter(trimMiddle(getPlayerName(rules, entrant)));
  /** Na placa cabe mais do que nas frases. Nome e sobrenome compridos já enchem uma linha cada, sem a letra do meio. */
  const toPlate = (entrant: Entrant) => entrant.members ? keepTeamLetter(trimMiddle(getPlayerName(rules, entrant), 34))
    : shortenName(entrant.name).replace(/^(\S{9,}) \S\. (?=\S{9})/, '$1 ');
  const getName = (id: string | null, write = toShort) => {
    const entrant = id && people.get(id);
    return entrant ? write(entrant) : id ? t('Fora da lista') : t('Ninguém ainda');
  };
  /** Os dois do jogo, do jeito mais curto em que não ficam iguais: "Ana L.", "Ana Lima" ou, se têm o mesmo nome, "312 Ana Lima" e a sede da equipe */
  const nameBoth = (ids: OpenIds, ...ways: ((entrant: Entrant) => string)[]) => {
    const names = [...ways, toPlate, ({ name }: Entrant) => name, (entrant: Entrant) => entrant.members ? trimMiddle(entrant.branchName, 34) : `${entrant.number ?? entrant.branchName} ${toPlate(entrant)}`]
      .map(write => ids.map(id => getName(id, write)) as Names);
    return names.find(([first, second]) => first !== second) ?? names[0];
  };
  const getNames = (ids: OpenIds) => nameBoth(ids, toShort);
  /** Quais dos dois são uma dupla chamada pelos nomes, que pede o verbo no plural */
  const getPairs = (ids: OpenIds) => ids.map(id => { const entrant = id && people.get(id); return !!entrant && isNamedPair(rules, entrant); }) as [boolean, boolean];

  /** O jogo aberto neste aparelho */
  const findDraft = ({ number, sides }: TournamentGame): GameDraft | null =>
    listDrafts(judgeId, modality.id).find(open => open.number === number && sides.every(({ id }) => !id || open.draft.ids.includes(id)))?.draft ?? null;
  /** Só se já marcou alguma coisa */
  const getDraft = (game: TournamentGame) => {
    const draft = findDraft(game);
    return draft && isStarted(draft) ? draft : null;
  };

  /** O jogo destes dois. O avulso que ficou pela metade neste aparelho não perde o número para outro. */
  const getGameBetween = (ids: Ids): TournamentGame => {
    const game = getGameOf(tournament, ids);
    if (game.result || game.number < FIRST_EXTRA) return game;
    const open = listDrafts(judgeId, modality.id).filter(({ number }) => number >= FIRST_EXTRA);
    const own = open.find(({ draft }) => ids.every(id => draft.ids.includes(id)));
    return { ...game, number: own?.number ?? Math.max(game.number, ...open.map(({ number }) => number + 1)) };
  };

  /** O número que o jogo destes dois tem agora. Se a montagem mudou e este ficou para outros, é o jogo que passou a ser deles. */
  const getCurrentNumber = (number: number, ids: Ids) => {
    const isTheirs = [...tournament.games, ...tournament.extras].some(game => game.number === number && (
      // No mata-mata a vaga não diz quem é: vale quem o juiz viu ali
      (number < FIRST_EXTRA && game.sides.every(({ slot }) => describeSlot(slot) || ids.includes(slot)))
      || [game.result, ...game.conflicts].some(version => version && ids.every(id => version.ids.includes(id)))));
    return isTheirs ? number : getGameBetween(ids).number;
  };
  // O que já foi marcado vai junto com os dois
  listDrafts(judgeId, modality.id).forEach(({ number, draft }) => {
    const current = getCurrentNumber(number, draft.ids);
    if (current === number) return;
    writeDraft(judgeId, modality.id, { number: current, ids: draft.ids }, draft);
    writeDraft(judgeId, modality.id, { number, ids: draft.ids }, null);
  });

  return {
    rules,
    modality,
    judgeId,
    findDraft,
    getGameBetween,
    getDraft,
    isTeam: isTeamModality(modality),
    entrants,
    tournament,
    /** Quantas quadras foram montadas. Nenhuma quando ninguém montou. */
    courts: plan ? plan.size / 2 : 0,
    getName: (id: string) => getName(id),
    getNames,
    getPairs,
    /** "Norte ganhou, 2 x 1" ou, em dupla, "Ana L. e Bia R. ganharam, 2 x 1" */
    describeResult: (result: PlayedGame, isShort?: boolean) => describeResult(rules, result, getNames(result.ids), result.winner !== null && getPairs(result.ids)[result.winner], isShort),

    /** Quem está de cada lado do desenho, na ordem do jogo. Nulo é a vaga que ainda não abriu. */
    getPieces(ids: OpenIds): (CourtSide | null)[] {
      const owners = ids.map(id => id ? people.get(id) : null);
      const colors = getPairColors(rules.venue, [owners[0], owners[1]], getColor);
      const names = nameBoth(ids);
      return ids.map((id, side) => {
        if (!id) return null;
        const owner = owners[side];
        return {
          name: names[side],
          color: colors[side],
          people: owner?.members?.length || 1,
          // Equipe mista tem mulheres e homens em quadra
          isWoman: owner?.members ? teamFigure : owner?.isWoman,
        };
      });
    },

    /** Equipe sem ninguém, e quem saiu da lista, não tem onde guardar a nota. Basta um dos dois ter. */
    canSave: (ids: OpenIds) => ids.some(id => { const entrant = id && people.get(id); return !!entrant && entrant.members?.length !== 0; }),

    /** O jogo deste número ou, com os dois, o jogo deles */
    findGame(asked: number, ids?: OpenIds): TournamentGame {
      const number = ids?.every(Boolean) ? getCurrentNumber(asked, ids as Ids) : asked;
      const planned = tournament.games.find(game => game.number === number);
      if (planned) return ids ? { ...planned, sides: planned.sides.map((side, index) => ({ ...side, id: ids[index] ?? side.id })) as TournamentGame['sides'] } : planned;
      const own = ids ?? listDrafts(judgeId, modality.id).find(open => open.number === number)?.draft.ids;
      const known = tournament.extras.find(game => game.number === number && (!own || own.every(id => game.sides.some(side => side.id === id))));
      return known ?? { ...getGameOf({ games: [], extras: [], tables: [] }, [own?.[0] ?? '', own?.[1] ?? '']), number };
    },

    /** Guarda os toques no aparelho. Se já acabam o jogo, como na luta, o resultado sobe na hora. */
    begin({ number, phase }: TournamentGame, ids: Ids, touches: Touch[]) {
      writeDraft(judgeId, modality.id, { number, ids }, { ids, touches, clock: STOPPED });
      const { outcome } = getLiveGame(rules, touches, !!phase);
      if (outcome) this.save({ number, ids, outcome, isConfirmed: false });
    },

    /** Os jogos que ficaram pela metade neste aparelho */
    listOpen(): { game: TournamentGame; draft: GameDraft }[] {
      return listDrafts(judgeId, modality.id).flatMap(({ number, draft: { ids } }) => {
        const game = this.findGame(number, ids);
        const draft = getDraft(game);
        return draft && !game.result ? [{ game, draft }] : [];
      });
    },
    /** Os que este juiz lançou e ainda não conferiu */
    listUnchecked: () => [...tournament.games, ...tournament.extras].filter(({ result }) => result?.judgeId === judgeId && !result.isConfirmed),

    /** Guarda no aparelho e já devolve os jogos como ficaram, para abrir o próximo */
    save(...notes: GameNote[]): Tournament {
      const changes = toChanges({ rules, plan, scores: view, players: entrants, judgeId, now: new Date().toISOString() }, ...notes)
        .map(change => ({ ...change, modalityId: modality.id, modelId, fields: [], seen: {} }));
      add(changes);
      return read(applyQueued(view, judgeId, changes));
    },
  };
}

export type Desk = ReturnType<typeof useGames>;

/** A versão que a tela mostra e as de outros juízes que dizem outra coisa. Quem acabou de lançar vê a sua, mesmo que valha outra. */
export function getVersions({ result, conflicts }: TournamentGame, judgeId: string, isMineFirst: boolean): { shown?: PlayedGame; others: PlayedGame[] } {
  const all = result ? [result, ...conflicts] : [];
  const shown = (isMineFirst && all.find(version => version.judgeId === judgeId)) || result;
  return { shown, others: all.filter(version => version !== shown) };
}
