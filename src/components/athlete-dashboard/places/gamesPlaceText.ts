import type { MyPlace } from '@/lib/api/myPlaces';
import { readGameKeys } from '@/lib/gameKeys';
import { findGroup, type Game, getGroupLetter, listGames, listPhases, parseSlot, readSeats } from '@/lib/games';
import { getGameNoun, getSuitNames, ofNoun, toSentence } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';
import { joinNames } from '@/lib/text';
import { bit, t } from '@/i18n/t';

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
  const { family, place, moves } = rules.sport;
  /** Na queda de braço ninguém troca de roupa */
  const isFight = !!moves;
  const noun = getGameNoun(rules);
  const { isMasculine } = noun;
  const own = listMyGames(source);
  const [next, ...others] = own;
  if (!next) return { phrase: t`Sem ${noun.one} ${isMasculine ? bit`marcado` : bit`marcada`} agora`, lines: [t`Se houver ${isMasculine ? bit`outro` : bit`outra`} ${noun.one}, ${isMasculine ? bit`ele` : bit`ela`} aparece aqui.`] };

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
      const turns = own.filter(({ phase }) => !phase).map(({ number }) => t`o ${games.findIndex(game => game.number === number) + 1}º`);
      return { next, phrase: t`${toSentence(place.one)} ${next.court}, grupo ${getGroupLetter(group)}`, lines: [keepNumbers(t`${childName ? bit`Joga` : bit`Você joga`} ${joinNames(turns)} jogo do grupo.`)] };
    }
  }

  const inPlace = ({ number, court, side }: MyGame) => t`${noun.one} ${number} ${place.isMasculine ? bit`no` : bit`na`} ${place.one} ${court}${isFight ? bit`, de ${suits[side]}` : bit``}`;
  const turn = all.filter(({ court, number }) => court === next.court && number <= next.number).length;
  const describeRival = () => {
    if (rival) return t`${team?.name ?? teamNames[entrantId]} contra ${rival}`;
    if (slot?.type === 'game') return t`Contra o ${slot.takesWinner ? bit`vencedor` : bit`perdedor`} ${ofNoun(noun)} ${slot.number}`;
    return slot && t('Adversário a definir');
  };
  return {
    next, rival,
    phrase: keepNumbers(isFight ? `${toSentence(place.one)} ${next.court}, ${noun.one} ${next.number}`
      : `${next.phase ? `${next.phase}: ${noun.one}` : toSentence(noun.one)} ${next.number}, ${place.one} ${next.court}`),
    lines: [
      isFight ? t`${childName ? bit`Entra` : bit`Você entra`} de ${suits[next.side]}.` : family === 'court' && describeRival(),
      t`${isFight && next.phase ? bit`${next.phase}, ` : bit``}${turn}${isMasculine ? bit`º` : bit`ª`} ${noun.one} ${ofNoun(place)} ${next.court}`,
      others.length > 0 && t`Depois: ${joinNames(others.map(inPlace))}`,
    ].filter((line): line is string => !!line).map(keepNumbers),
  };
}
