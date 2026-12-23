import { useMemo } from 'react';
import type { CourtSide } from '@/components/venue/CourtBoard';
import { getPairColors } from '@/components/venue/courts';
import { getTeamColors } from '@/components/venue/Piece';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { applyQueued, type Score } from '@/lib/api/scores';
import type { Names } from '@/lib/gameText';
import {
  FIRST_EXTRA, type GameNote, getGameOf, getPlayerName, getTournament, type PlayedGame, readGames, readSeats, toChanges, type Tournament, type TournamentGame,
} from '@/lib/games';
import { isWomenOnly } from '@/lib/gender';
import { readHeatPlan } from '@/lib/heats';
import { getLiveGame, type Touch } from '@/lib/liveGame';
import { keepTeamLetter, shortenName, trimMiddle } from '@/lib/names';
import type { GameRules } from '@/lib/sports';
import type { LauncherProps } from '../launchers';
import { type GameDraft, isStarted, listDrafts, readDraft, STOPPED, writeDraft } from './gameDraft';
import type { Ids, OpenIds } from './useGameLaunch';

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
  const getName = (id: string | null) => {
    const entrant = id && people.get(id);
    return entrant ? keepTeamLetter(trimMiddle(getPlayerName(rules, entrant))) : 'Fora da lista';
  };

  /** O jogo aberto neste aparelho. Se depois trocaram quem joga, não vale mais. */
  const findDraft = ({ number, sides }: TournamentGame): GameDraft | null => {
    const draft = readDraft(judgeId, modality.id, { number, ids: sides.map(({ id }) => id) as OpenIds });
    return draft && sides.every(({ id }) => !id || draft.ids.includes(id)) ? draft : null;
  };
  /** Só se já marcou alguma coisa */
  const getDraft = (game: TournamentGame) => {
    const draft = findDraft(game);
    return draft && isStarted(draft) ? draft : null;
  };

  return {
    rules,
    modality,
    judgeId,
    findDraft,
    getDraft,
    isTeam: isTeamModality(modality),
    entrants,
    tournament,
    /** Quantas quadras foram montadas. Nenhuma quando ninguém montou. */
    courts: plan ? plan.size / 2 : 0,
    getName,
    getNames: (ids: OpenIds) => ids.map(getName) as Names,

    /** Quem está de cada lado do desenho, na ordem do jogo. Nulo é a vaga que ainda não abriu. */
    getPieces(ids: OpenIds): (CourtSide | null)[] {
      const owners = ids.map(id => id ? people.get(id) : null);
      const colors = getPairColors(rules.venue, [owners[0], owners[1]], getColor);
      return ids.map((id, side) => {
        if (!id) return null;
        const owner = owners[side];
        return {
          // Nome e sobrenome compridos já enchem uma linha cada, sem a letra do meio. Na placa cabe mais nome de equipe do que nas frases.
          name: !owner ? getName(id)
            : owner.members ? keepTeamLetter(trimMiddle(getPlayerName(rules, owner), 34))
            : shortenName(owner.name).replace(/^(\S{9,}) \S\. (?=\S{9})/, '$1 '),
          color: colors[side],
          isPair: rules.sport.family !== 'court' && (owner?.members?.length ?? 0) > 1,
          // Equipe mista tem mulheres e homens em quadra
          isWoman: owner?.members ? teamFigure : owner?.isWoman,
        };
      });
    },

    /** Equipe sem ninguém não tem onde guardar a nota. Basta uma das duas ter gente. */
    canSave: (ids: OpenIds) => ids.some(id => id && people.get(id)?.members?.length !== 0),

    /** O jogo deste número. O que não estava marcado se acha também por quem joga. */
    findGame(number: number, ids?: OpenIds): TournamentGame {
      const planned = tournament.games.find(game => game.number === number);
      if (planned) return !ids || planned.result ? planned : { ...planned, sides: planned.sides.map((side, index) => ({ ...side, id: ids[index] ?? side.id })) as TournamentGame['sides'] };
      const own = ids ?? listDrafts(judgeId, modality.id).find(open => open.number === number)?.draft.ids;
      const known = tournament.extras.find(game => game.number === number && (!own || own.every(id => game.sides.some(side => side.id === id))));
      return known ?? { ...getGameOf({ games: [], extras: [], tables: [] }, [own?.[0] ?? '', own?.[1] ?? '']), number };
    },

    /** O jogo destes dois. O avulso que ficou pela metade neste aparelho não perde o número para outro. */
    getGameBetween(ids: Ids): TournamentGame {
      const game = getGameOf(tournament, ids);
      if (game.result || game.number < FIRST_EXTRA) return game;
      const open = listDrafts(judgeId, modality.id).filter(({ number }) => number >= FIRST_EXTRA);
      const own = open.find(({ draft }) => ids.every(id => draft.ids.includes(id)));
      return { ...game, number: own?.number ?? Math.max(game.number, ...open.map(({ number }) => number + 1)) };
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
        const game = this.findGame(number, number < FIRST_EXTRA ? undefined : ids);
        const draft = getDraft(game);
        return draft && !game.result ? [{ game, draft }] : [];
      });
    },
    /** Os que este juiz lançou e ainda não conferiu */
    listUnchecked: () => [...tournament.games, ...tournament.extras].filter(({ result }) => result?.judgeId === judgeId && !result.isConfirmed),

    /** Guarda no aparelho e já devolve os jogos como ficaram, para abrir o próximo */
    save(...notes: GameNote[]): Tournament {
      const changes = toChanges({ rules, plan, scores: view, players: entrants, judgeId, now: new Date().toISOString() }, ...notes)
        .map(change => ({ ...change, modalityId: modality.id, modelId, fields: [] }));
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
