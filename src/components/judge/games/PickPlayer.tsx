import { useState } from 'react';
import { useBackButton } from '@/hooks/useBackButton';
import { getGameLabel, getGameVerb } from '@/lib/gameText';
import { getPendingGames, type TournamentGame } from '@/lib/games';
import { getGameNoun } from '@/lib/planText';
import { PersonPicker } from '../PersonPicker';
import { SCROLL_AREA } from '../LauncherShell';
import type { GameRef } from './gameDraft';
import { describeGame, describeWait } from './NextGame';
import { Notice } from './Notice';
import { Screen } from './parts';
import type { GameLaunch, OpenIds } from './useGameLaunch';
import type { Desk } from './useGames';
import { bit, t } from '@/i18n/t';

const listPeople = ({ entrants }: Desk, describe: (id: string) => string) =>
  entrants.map(({ id, name, number }) => ({ id, label: name, number, hint: describe(id) }));

/** Para não errar de pessoa: "Nº 100, Porto Alegre". A equipe que já diz a sede no nome não repete. */
function describeOrigin({ entrants }: Desk, id: string) {
  const { name, number, branchName, members } = entrants.find(entrant => entrant.id === id)!;
  const isKnown = members && branchName.split(/\s/).some(word => word.length > 3 && name.includes(word));
  return [number && t`Nº ${number}`, !isKnown && branchName].filter(Boolean).join(', ');
}

/** Os dois, um de cada vez, e abre o jogo deles. Se não estava marcado, vira um jogo extra. */
export function PickPair({ desk, launch, last = null }: { desk: Desk; launch: GameLaunch; last?: GameRef | null }) {
  const [first, setFirst] = useState<string | null>(null);
  useBackButton(first ? 1 : 0, () => setFirst(null));
  const { rules, tournament, courts } = desk;
  const noun = getGameNoun(rules);
  const label = (number: number) => getGameLabel(rules, number).toLowerCase();

  const describePerson = (id: string) => {
    const [next] = getPendingGames(tournament, id);
    if (next) return t`Próximo: ${label(next.number)}`;
    return courts > 0 ? t`Sem ${noun.one} pela frente` : describeOrigin(desk, id);
  };
  const describeRival = (id: string) => {
    const game = desk.getGameBetween([first!, id]);
    if (game.result) return `${getGameLabel(rules, game.number)}: ${desk.describeResult(game.result)}`;
    return game.court > 0 ? describeGame(desk, game) : courts > 0 ? t`${noun.isMasculine ? bit`Não está marcado: vira um` : bit`Não está marcada: vira uma`} ${noun.one} extra` : describeOrigin(desk, id);
  };
  /** Primeiro quem tem jogo marcado com a pessoa */
  const listRivals = () => {
    const isMarked = ({ id }: { id: string }) => { const { court, result } = desk.getGameBetween([first!, id]); return court > 0 && !result; };
    const rivals = listPeople(desk, describeRival).filter(({ id }) => id !== first);
    return [...rivals.filter(isMarked), ...rivals.filter(rival => !isMarked(rival))];
  };
  const open = (second: string) => {
    const game = desk.getGameBetween([first!, second]);
    const target = { view: { name: 'game' as const, number: game.number, ids: game.sides.map(({ id }) => id) as OpenIds } };
    if (launch.view) launch.change(target); else launch.open(target);
  };

  return (
    <Screen
      id={`dois:${first}`}
      title={first ? desk.getName(first) : courts > 0 ? t`Procurar ${noun.isMasculine ? bit`um` : bit`uma`} ${noun.one}` : desk.modality.nome}
      question={first ? t('Contra quem?') : t`Quem vai ${getGameVerb(rules).toDo}?`}
      onBack={first ? () => setFirst(null) : launch.view ? launch.back : undefined}
    >
      {/* Sem montagem, esta é a primeira tela: só aqui se volta para o que ficou pela metade */}
      {!first && !launch.view && <Notice desk={desk} launch={launch} last={last} />}
      <div className={SCROLL_AREA}>
        <PersonPicker key={first} people={first ? listRivals() : listPeople(desk, describePerson)} onPick={first ? open : setFirst} />
      </div>
    </Screen>
  );
}

interface PickSideProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  ids: OpenIds;
  side: 0 | 1;
}

/** A vaga ainda não abriu, mas o juiz vê quem está ali. Quem pode ser vem primeiro. */
export function PickSide({ desk, launch, game, ids, side }: PickSideProps) {
  const { waitsFor = [], tied = [] } = game.sides[side];
  const likely = new Set([...tied, ...waitsFor.flatMap(number => desk.tournament.games.find(other => other.number === number)?.sides.map(({ id }) => id) ?? [])]);
  const people = listPeople(desk, id => likely.has(id) ? t('Pode ser') : describeOrigin(desk, id)).filter(({ id }) => !ids.includes(id));
  const pick = (id: string) => launch.change({ view: { name: 'game', number: game.number, ids: side === 0 ? [id, ids[1]] : [ids[0], id] } });
  return (
    <Screen id={`vaga:${game.number}:${side}`} title={describeGame(desk, game)} question={t('Quem está aqui?')} onBack={launch.back}>
      <p className="text-sm">{describeWait(desk, game)}</p>
      <div className={SCROLL_AREA}>
        <PersonPicker people={people.sort((a, b) => Number(likely.has(b.id)) - Number(likely.has(a.id)))} onPick={pick} />
      </div>
    </Screen>
  );
}
