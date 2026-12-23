import type { MyPlace } from '@/lib/api/myPlaces';
import { readGameKeys } from '@/lib/gameKeys';
import { findGroup, type Game, getGroupLetter, listGames, listPhases, parseSlot, readSeats } from '@/lib/games';
import { joinNames } from '@/lib/names';
import { toSentence } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';

type MyGamesSource = Pick<MyPlace, 'plan' | 'scores' | 'entrantId' | 'team' | 'teamNames' | 'childName'>;

interface MyGame extends Game {
  /** Esquerda ou direita */
  side: 0 | 1;
  phase?: string;
}

/** Os jogos que a pessoa ainda tem, na ordem. No mata-mata, o lugar chega na nota dela depois que o juiz confere. */
export function listMyGames({ plan, scores, entrantId }: MyGamesSource): MyGame[] {
  const done = new Set(scores.flatMap(({ values }) => [...readGameKeys(values)].flatMap(([number, { resultado }]) => resultado ? [number] : [])));
  const seats = readSeats(scores).filter(({ id }) => id === entrantId);
  const phases = listPhases(plan);
  const games = listGames(plan.places).flatMap((game): MyGame[] => {
    const lane = seats.find(({ number }) => number === game.number)?.lane;
    const side = lane ? (lane - 1) % 2 : game.slots.indexOf(entrantId);
    if (side < 0 || done.has(game.number)) return [];
    return [{ ...game, side: side as 0 | 1, phase: phases.find(({ games: list }) => list.some(({ number }) => number === game.number))?.name }];
  });
  // Quem passa direto por falta do adversário já tem o lugar na fase seguinte: vale só o último
  const knockout = games.filter(({ phase }) => phase);
  return [...games.filter(({ phase }) => !phase), ...knockout.slice(-1)];
}

/** De que cor é a roupa do primeiro e do segundo da luta */
const getSuitNames = ({ venue }: GameRules) => [venue === 'judo' ? 'branco' : 'vermelho', 'azul'];

export interface MyGamesText {
  /** Em letra grande */
  phrase: string;
  lines: string[];
  /** O jogo do desenho. Vazio quando não falta nenhum. */
  next?: MyGame;
  /** O nome da outra equipe, quando já se sabe */
  rival?: string;
}

/** "quadra 2" não quebra no meio da linha */
const keepNumbers = (text: string) => text.replace(/ (?=\d)/g, '\u00a0');

/** Onde a pessoa joga, sem nada que conte a colocação: nunca "1º do grupo A" */
export function describeMyGames(source: MyGamesSource, rules: GameRules): MyGamesText {
  const { plan, entrantId, team, teamNames, childName } = source;
  const { family, place: { one: place, isMasculine } } = rules.sport;
  const isFight = family === 'fight';
  const noun = isFight ? 'luta' : 'jogo';
  const own = listMyGames(source);
  const [next, ...others] = own;
  if (!next) return { phrase: `Sem ${noun} ${isFight ? 'marcada' : 'marcado'} agora`, lines: [`Se houver ${isFight ? 'outra luta, ela' : 'outro jogo, ele'} aparece aqui.`] };

  const all = listGames(plan.places);
  const suits = getSuitNames(rules);
  const rivalSlot = next.slots[1 - next.side];
  const slot = parseSlot(rivalSlot);
  const rival = family !== 'court' || slot ? undefined : teamNames[rivalSlot];

  // Na mesa, o grupo inteiro joga no mesmo lugar: basta dizer qual é, e em que jogos a pessoa entra
  const { groups = [] } = plan;
  const group = findGroup(groups, next.slots);
  if (family === 'racket' && group >= 0 && groups.length > 1) {
    const games = all.filter(({ slots }) => findGroup(groups, slots) === group);
    if (games.every(({ court }) => court === next.court)) {
      const turns = own.filter(({ phase }) => !phase).map(({ number }) => `o ${games.findIndex(game => game.number === number) + 1}º`);
      return { next, phrase: `${toSentence(place)} ${next.court}, grupo ${getGroupLetter(group)}`, lines: [keepNumbers(`${childName ? 'Joga' : 'Você joga'} ${joinNames(turns)} jogo do grupo.`)] };
    }
  }

  const inPlace = ({ number, court, side }: MyGame) => `${noun} ${number} ${isMasculine ? 'no' : 'na'} ${place} ${court}${isFight ? `, de ${suits[side]}` : ''}`;
  const turn = all.filter(({ court, number }) => court === next.court && number <= next.number).length;
  const describeRival = () => {
    if (rival) return `${team?.name ?? teamNames[entrantId]} contra ${rival}`;
    if (slot?.type === 'game') return `Contra o ${slot.takesWinner ? 'vencedor' : 'perdedor'} do jogo ${slot.number}`;
    return slot && 'Adversário a definir';
  };
  return {
    next, rival,
    phrase: keepNumbers(isFight ? `${toSentence(place)} ${next.court}, luta ${next.number}`
      : `${next.phase ? `${next.phase}: jogo` : 'Jogo'} ${next.number}, ${place} ${next.court}`),
    lines: [
      isFight ? `${childName ? 'Entra' : 'Você entra'} de ${suits[next.side]}.` : family === 'court' && describeRival(),
      `${isFight && next.phase ? `${next.phase}, ` : ''}${turn}${isFight ? 'ª' : 'º'} ${noun} ${isMasculine ? 'do' : 'da'} ${place} ${next.court}`,
      others.length > 0 && `Depois: ${joinNames(others.map(inPlace))}`,
    ].filter((line): line is string => !!line).map(keepNumbers),
  };
}
