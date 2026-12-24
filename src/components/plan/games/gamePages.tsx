import type { CSSProperties, ReactNode } from 'react';
import { CourtBoard } from '@/components/venue/CourtBoard';
import { type GameSeat, GroupTable, MatchTable } from '@/components/venue/GroupTable';
import type { PieceData } from '@/components/venue/Piece';
import { type Game, getGroupLetter, isPending, listPhases, listWaves, type TournamentGame } from '@/lib/games';
import { joinNames } from '@/lib/text';
import { countNoun, toSentence } from '@/lib/planText';
import type { Noun } from '@/lib/sports';
import { Standings } from './Standings';
import type { GamesPlan } from './useGamesPlan';
import { describeBypassed, describeConflict, describeGame, describeResult } from './words';
import { bit, masculine, t, tAs } from '@/i18n/t';

/** O que aparece de uma vez, entre as setas */
export interface GamePage {
  label: string;
  /** Quem está nela, para achar pelo nome */
  ids: string[];
  /** Nada mais a jogar aqui */
  isDone: boolean;
  draw: () => ReactNode;
}

export interface GameTab {
  id: 'games' | 'table' | 'groups' | 'knockout';
  label: string;
  pages: GamePage[];
}

const chunk = <T,>(items: T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

/** Junta o que vem em sequência até encher a página, sem dividir nenhum */
const pack = <T,>(items: T[], getSize: (item: T) => number, limit: number): T[][] => items.reduce<T[][]>((pages, item) => {
  const last = pages.at(-1);
  if (last && [...last, item].reduce((total, each) => total + getSize(each), 0) <= limit) last.push(item);
  else pages.push([item]);
  return pages;
}, []);

/** "Jogos 3 e 4 de 10", "Grupos A a C de 13" */
const describeRange = ({ one, many }: Noun, items: (string | number)[], total: number) => {
  const text = t`${toSentence(items.length === 1 ? one : many)} ${items.length <= 2 ? joinNames(items.map(String)) : bit`${items[0]} a ${items.at(-1)}`}`;
  return items.length < total ? tAs('parte de um total')`${text} de ${total}` : text;
};

/** Quantas por linha no computador */
const toColumns = (count: number) => ({ '--columns': count }) as CSSProperties;

const VICTORY: Noun = { one: t('vitória'), many: t('vitórias'), isMasculine: masculine('vitória') };
const GROUP: Noun = { one: t('grupo'), many: t('grupos'), isMasculine: masculine('grupo', true) };

/** "Grupo A, mesa 1" */
export function getGroupTitle({ rules, plan, tournament, describeGroup }: GamesPlan, group: number) {
  const { place } = rules.sport;
  const courts = [...new Set(tournament.games.filter(game => game.group === group).map(({ court }) => court))].sort((a, b) => a - b);
  const name = plan!.groups!.length === 1 ? t('Todos contra todos') : toSentence(describeGroup(group));
  return courts.length === 0 ? name : `${name}, ${courts.length === 1 ? place.one : place.many} ${joinNames(courts.map(String))}`;
}

function GroupSeats({ games, group, onOpen }: { games: GamesPlan; group: number; onOpen: () => void }) {
  const { rules, plan, tournament, noun, toEntrantPiece, getChair, getWins, listPassers, getSuits } = games;
  const own = tournament.games.filter(game => game.group === group);
  const done = own.filter(({ result }) => result).length;
  const passers = listPassers(group);
  const rows = tournament.tables[group];
  const suits = getSuits();
  const people = plan!.groups![group].map((id, index): GameSeat => {
    const row = rows.find(other => other.id === id)!;
    return {
      ...toEntrantPiece(id, { ...(suits && { color: suits[index] }), ...(passers.includes(id) && { badge: t`${passers.indexOf(id) + 1}º` }) }),
      id, tag: row.isOut ? t('Não veio') : row.played > 0 ? countNoun(getWins(id), VICTORY) : undefined,
    };
  });
  const chair = getChair(group);
  return (
    <GroupTable
      venue={rules.venue}
      label={getGroupTitle(games, group)}
      hint={done === 0 ? countNoun(own.length, noun) : done < own.length ? t`${done} de ${countNoun(own.length, noun)}` : t('Terminou')}
      people={chair ? [...people, { ...chair, id: 'livre' }] : people}
      onOpen={onOpen}
    />
  );
}

/** Embaixo do jogo, o que as placas não dizem */
export function describeNote(games: GamesPlan, { result, sides, conflicts, bypassed }: TournamentGame) {
  if (!result) return sides.some(({ isProvisional }) => isProvisional) ? t('Falta conferir quem passou') : undefined;
  return [
    describeResult(games.rules, result),
    ...conflicts.map(other => describeConflict(games.rules, other, games.getCall)),
    bypassed.length > 0 && describeBypassed(games, bypassed),
  ].filter(Boolean).join('. ') || undefined;
}

/** Um jogo em cima da faixa da mesa */
function MatchGame({ games, game, hint }: { games: GamesPlan; game: TournamentGame; hint?: string }) {
  const { rules, toSidePieces } = games;
  // Na luta não há placar para pôr na placa
  const [first, second] = toSidePieces(game).map((side, index) => ({ ...side, id: game.slots[index], tag: rules.sport.moves && game.result?.winner === index ? t('Ganhou') : undefined }));
  return (
    <MatchTable
      venue={rules.venue}
      label={describeGame(rules, game)}
      hint={hint}
      sides={[first, second]}
      note={describeNote(games, game)}
    />
  );
}

/** Um jogo na quadra inteira, com as equipes nela */
function CourtGame({ games, game }: { games: GamesPlan; game: TournamentGame }) {
  const { rules, plan, toSidePieces, describeGroup } = games;
  const label = describeGame(rules, game);
  const hint = game.phase ?? (plan!.groups!.length > 1 ? toSentence(describeGroup(game.group)) : undefined);
  const note = describeNote(games, game);
  const [first, second] = toSidePieces(game);
  // Quem perdeu também esteve em quadra
  const onCourt = (side: PieceData): PieceData => side.result ? { ...side, tone: undefined } : side;
  return (
    <section aria-label={label}>
      <div className="games-title"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <CourtBoard venue={rules.venue} sides={[onCourt(first), onCourt(second)]} label={label} pulledTo={rules.venue === 'tug' ? game.result?.winner ?? undefined : undefined} />
      {note && <p className="games-note pt-3">{note}</p>}
    </section>
  );
}

/** As abas da montagem e o que cabe de uma vez em cada uma. No computador cabe mais. */
export function listTabs(games: GamesPlan, isWide: boolean, onOpenGroup: (group: number) => void): GameTab[] {
  const { rules, noun, plan, tournament } = games;
  const { groups = [] } = plan!;
  const phases = listPhases(plan!);
  const byNumber = new Map(tournament.games.map(game => [game.number, game]));
  const open = (list: Game[]) => list.map(({ number }) => byNumber.get(number)!);
  const toPage = (label: string, own: TournamentGame[], draw: () => ReactNode, ids = own.flatMap(({ sides, slots }) => [...slots, ...sides.map(({ id }) => id ?? '')])): GamePage =>
    ({ label, ids, isDone: !own.some(isPending), draw });
  const toGroupPage = (list: number[], draw: () => ReactNode) => toPage(
    describeRange(GROUP, list.map(getGroupLetter), groups.length), tournament.games.filter(({ group }) => list.includes(group)), draw, list.flatMap(group => groups[group]));
  const all = groups.map((_, group) => group);

  if (rules.sport.family === 'court') {
    const waves = listWaves(plan!).map(open);
    // No celular, duas quadras por vez: as de uma leva grande se dividem, e os jogos sozinhos se juntam. No computador, cada linha é o que acontece ao mesmo tempo.
    const columns = plan!.size / 2 % 2 === 0 ? 2 : 3;
    const pages = pack(isWide ? waves : waves.flatMap(wave => chunk(wave, 2)), wave => wave.length, isWide ? columns * 2 : 2).map(page => page.flat());
    const toCourts = (own: TournamentGame[]) => {
      const count = Math.min(columns, own.length);
      return <div className={`games-list is-courts ${count === 3 ? 'is-three' : ''}`} style={toColumns(count)}>{own.map(game => <CourtGame key={game.number} games={games} game={game} />)}</div>;
    };
    const list: GameTab = { id: 'games', label: toSentence(noun.many), pages: pages.map(own => toPage(describeRange(noun, own.map(({ number }) => number), tournament.games.length), own, () => toCourts(own))) };
    if (groups.length === 0) return [list];
    const toTables = (own: number[]) => <div className="games-list is-tables" style={toColumns(Math.min(2, own.length))}>{own.map(group => <Standings key={group} games={games} group={group} title={groups.length === 1 ? t('Todos contra todos') : toSentence(games.describeGroup(group))} />)}</div>;
    const toFinals = (own: typeof phases) => (
      <div className="games-list">{own.flatMap(({ name, games: list }) => open(list).map(game => <MatchGame key={game.number} games={games} game={game} hint={name} />))}</div>
    );
    return [list, {
      id: 'table', label: t('Tabela'),
      pages: [
        ...pack(all, group => groups[group].length, isWide ? Infinity : 8).map(own => toGroupPage(own, () => toTables(own))),
        ...pack(phases, phase => phase.games.length, isWide ? 8 : 4).map(own => toPage(toSentence(joinNames(own.map(({ name }) => name)).toLowerCase()), own.flatMap(({ games: list }) => open(list)), () => toFinals(own))),
      ],
    }];
  }

  return [
    ...(groups.length > 0 ? [{
      id: 'groups' as const, label: groups.length === 1 ? toSentence(noun.many) : t('Grupos'),
      pages: chunk(all, isWide ? all.length : 3).map(own => toGroupPage(own, () => (
        <div className="games-list">{own.map(group => <GroupSeats key={group} games={games} group={group} onOpen={() => onOpenGroup(group)} />)}</div>
      ))),
    }] : []),
    ...(phases.length > 0 ? [{
      id: 'knockout' as const, label: t('Mata-mata'),
      pages: phases.flatMap(({ name, games: list }) => {
        const parts = chunk(open(list), isWide ? 18 : 6);
        return parts.map(own => toPage(
          parts.length === 1 ? name : t`${name}, ${own.length === 1 ? noun.one : noun.many} ${own.length === 1 ? own[0].number : bit`${own[0].number} a ${own.at(-1)!.number}`}`,
          own, () => <div className="games-list">{own.map(game => <MatchGame key={game.number} games={games} game={game} />)}</div>,
        ));
      }),
    }] : []),
  ];
}
