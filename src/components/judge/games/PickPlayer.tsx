import { useState } from 'react';
import { describeResult, getGameLabel, getGameNoun } from '@/lib/gameText';
import { getPendingGames, type TournamentGame } from '@/lib/games';
import { PersonPicker } from '../PersonPicker';
import { SCROLL_AREA } from '../LauncherShell';
import { describeGame, describeWait } from './NextGame';
import { Screen } from './parts';
import type { GameLaunch, OpenIds } from './useGameLaunch';
import type { Desk } from './useGames';

const listPeople = ({ entrants }: Desk, describe: (id: string) => string) =>
  entrants.map(({ id, name, number }) => ({ id, label: name, number, hint: describe(id) }));

/** Os dois, um de cada vez, e abre o jogo deles. Se não estava marcado, vira um jogo extra. */
export function PickPair({ desk, launch }: { desk: Desk; launch: GameLaunch }) {
  const [first, setFirst] = useState<string | null>(null);
  const { rules, tournament, courts } = desk;
  const noun = getGameNoun(rules);
  const label = (number: number) => getGameLabel(rules, number).toLowerCase();

  const describePerson = (id: string) => {
    const [next] = getPendingGames(tournament, id);
    if (next) return `Próximo: ${label(next.number)}`;
    return courts > 0 ? `Sem ${noun.one} pela frente` : 'Toque para escolher';
  };
  const describeRival = (id: string) => {
    const game = desk.getGameBetween([first!, id]);
    if (game.result) return `${getGameLabel(rules, game.number)}: ${describeResult(rules, game.result, desk.getNames(game.result.ids))}`;
    return game.court > 0 ? describeGame(desk, game) : courts > 0 ? `${noun.isMasculine ? 'Não está marcado: vira um jogo' : 'Não está marcada: vira uma luta'} extra` : 'Toque para começar';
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
      title={first ? desk.getName(first) : courts > 0 ? `Procurar ${noun.isMasculine ? 'um' : 'uma'} ${noun.one}` : 'Ninguém montou os jogos: escolha quem joga'}
      question={first ? 'Contra quem?' : 'Quem vai jogar?'}
      onBack={first ? () => setFirst(null) : launch.view ? launch.back : undefined}
      onClose={launch.close}
    >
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
  const people = listPeople(desk, id => likely.has(id) ? 'Pode ser' : 'Outro grupo').filter(({ id }) => !ids.includes(id));
  const pick = (id: string) => launch.change({ view: { name: 'game', number: game.number, ids: side === 0 ? [id, ids[1]] : [ids[0], id] } });
  return (
    <Screen id={`vaga:${game.number}:${side}`} title={describeGame(desk, game)} question="Quem está aqui?" onBack={launch.back} onClose={launch.close}>
      <p className="text-sm">{describeWait(desk, game)}</p>
      <div className={SCROLL_AREA}>
        <PersonPicker people={people.sort((a, b) => Number(likely.has(b.id)) - Number(likely.has(a.id)))} onPick={pick} />
      </div>
    </Screen>
  );
}
