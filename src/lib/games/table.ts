import { type GameRules, getPart, type Pair } from '../sports';
import { flipOutcome, type PlayedGame } from './notes';
import { t } from '@/i18n/t';

/** Só a organização e o juiz veem a tabela */
export interface TableRow {
  id: string;
  /** A partir de 1. Quem a conta não separa fica com a mesma posição. */
  position: number;
  /** Pela regra do esporte: 3, 1 e 0 no futebol. Em quase todos, são as vitórias. */
  points: number;
  played: number;
  /** Gols, sets, puxadas ou golpes: feitos e sofridos */
  scored: Pair;
  /** Por que está na frente de quem vem depois com os mesmos pontos: "na frente " + "por saldo de gols" */
  reason?: string;
  /** Faltou a todos os jogos: não passa */
  isOut: boolean;
}

interface Criterion {
  reason: string;
  rate: (id: string, tied: string[]) => number;
}

const add = (total: Pair, [own, other]: Pair): Pair => [total[0] + own, total[1] + other];
/** Ganhos divididos por perdidos. Sem perder nenhum, é o maior possível. */
const divide = ([won, lost]: Pair) => won && won / lost;

/** A tabela do grupo com os jogos que valem, do primeiro ao último */
export function rankGroup(rules: GameRules, group: string[], games: PlayedGame[]): TableRow[] {
  const { sport, format: { tempos } } = rules;
  const inGroup = games.filter(({ ids }) => ids.every(id => group.includes(id)));
  /** Os jogos de alguém, sempre do lado dele */
  const listOwn = (id: string, rivals = group) => inGroup.flatMap(game =>
    game.ids[0] === id && rivals.includes(game.ids[1]) ? [game] : game.ids[1] === id && rivals.includes(game.ids[0]) ? [flipOutcome(game)] : []);
  const getPoints = (id: string, rivals?: string[]) => listOwn(id, rivals).reduce((total, { winner, reason }) =>
    total + (winner === 0 ? sport.points[0] : reason ? 0 : winner === null ? sport.points[1] : sport.points[2]), 0);
  const getScored = (id: string, rivals?: string[]) => listOwn(id, rivals).reduce<Pair>((total, { score }) => add(total, score), [0, 0]);
  const getSetPoints = (id: string, rivals?: string[]) => listOwn(id, rivals).flatMap(({ sets }) => sets ?? []).reduce(add, [0, 0]);
  /** Um jogo lançado só com os sets, sem os pontos, deixa a conta dos pontos injusta para todos */
  const hasSetPoints = (ids: string[], rivals?: string[]) => ids.every(id => listOwn(id, rivals).every(({ sets, winner, reason }) => sets || (winner === null && reason)));

  const direct: Criterion = { reason: t('pelo confronto direto'), rate: (id, tied) => tied.length === 2 ? getPoints(id, tied) : 0 };
  /** Na raquete, só contam os jogos entre quem empatou */
  const scope = (tied: string[]) => sport.family === 'racket' ? tied : group;
  const ratios: Criterion[] = [
    { reason: t`pela média de ${getPart(rules).many}`, rate: (id, tied) => divide(getScored(id, scope(tied))) },
    { reason: t`pela média de ${sport.unit.many}`, rate: (id, tied) => hasSetPoints(tied, scope(tied)) ? divide(getSetPoints(id, scope(tied))) : 0 },
  ];
  const criteria: Criterion[] = sport.moves
    ? [{ reason: t('pela soma dos golpes'), rate: id => getScored(id)[0] }, direct]
    : sport.family === 'racket'
      ? [direct, { reason: t('pelos jogos entre quem empatou'), rate: (id, tied) => getPoints(id, tied) }, ...ratios]
      : tempos
        ? [direct, { reason: t`por saldo de ${sport.unit.many}`, rate: id => getScored(id)[0] - getScored(id)[1] }, { reason: t`por mais ${sport.unit.many}`, rate: id => getScored(id)[0] }]
        : [direct, ...ratios];

  const split = (ids: string[], rate: (id: string) => number) => {
    const rates = new Map(ids.map(id => [id, rate(id)]));
    return [...new Set(rates.values())].sort((a, b) => b - a).map(value => ids.filter(id => rates.get(id) === value));
  };
  /** Quando alguém se separa, a conta recomeça com quem continua empatado */
  const separate = (tied: string[]): { ids: string[]; reason?: string }[] => {
    if (tied.length > 1) for (const { reason, rate } of criteria) {
      const parts = split(tied, id => rate(id, tied));
      if (parts.length > 1) return parts.flatMap((part, index) => {
        const inner = separate(part);
        return index === parts.length - 1 ? inner : [...inner.slice(0, -1), { ...inner.at(-1)!, reason }];
      });
    }
    return [{ ids: tied }];
  };

  let position = 1;
  return split(group, getPoints).flatMap(separate).flatMap(({ ids, reason }) => {
    const rows = ids.map((id): TableRow => {
      const own = listOwn(id);
      return {
        id, position, points: getPoints(id), played: own.length, scored: getScored(id), ...(reason && { reason }),
        isOut: own.length > 0 && own.every(({ winner, reason: why }) => why === 'missed' && winner !== 0),
      };
    });
    position += ids.length;
    return rows;
  });
}
