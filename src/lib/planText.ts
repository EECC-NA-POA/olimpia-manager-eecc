import type { CampoModelo } from '@/types/dynamicScoring';
import { COLOR_NAMES, getBoard, getColor } from './boardGames';
import { FINAL_HEAT } from './scoring';
import { getRulesKind, getSavedVenue, type TemplateKind } from './scoringTemplates';
import { type GameRules, type Noun, readGameRules } from './sports';
import { getTargetText, readTargetRules } from './targets';
import type { RoundVenue } from './venues';
import { isWorkVenue } from './venues/criteria';

/** Como cada modalidade chama a vez e o lugar de quem compete */
export interface PlanText {
  /** Quem compete junto: "bateria", "turno", "grupo" */
  turn: Noun;
  /** "raia 4", "alvo 3, letra B" */
  getLane: (lane: number) => string;
  /** "o alvo 3", e não "a alvo 3" */
  isLaneMasculine?: boolean;
}

export const HEAT_TEXT: PlanText = {
  turn: { one: 'bateria', many: 'baterias' },
  getLane: lane => `raia ${lane}`,
};

/** Na rua, na trilha e na água aberta, a turma que larga junta é uma onda */
const WAVE_TEXT: PlanText = { ...HEAT_TEXT, turn: { one: 'onda', many: 'ondas' } };
const WAVE_VENUES = ['road', 'trail', 'walk', 'bike', 'open'];

/** Saltos e lançamentos: uma fila de cada vez */
export const GROUP_TEXT: PlanText = { turn: { one: 'grupo', many: 'grupos', isMasculine: true }, getLane: lane => `vez ${lane}` };
/** Diante dos jurados: a ordem de quem se apresenta, ou o número escrito em cada trabalho */
const TURN_TEXT: PlanText = { turn: { one: 'ordem', many: 'ordens' }, getLane: number => `vez ${number}` };
const WORK_TEXT: PlanText = { ...TURN_TEXT, getLane: number => `trabalho ${number}`, isLaneMasculine: true };
export const getOrderText = (venue: string | null | undefined) => isWorkVenue(venue) ? WORK_TEXT : TURN_TEXT;
/** Xadrez e dama: a cadeira diz a mesa e a cor */
export const CHESS_TEXT: PlanText = {
  turn: { one: 'turno', many: 'turnos', isMasculine: true },
  getLane: seat => `mesa ${getBoard(seat)}, ${COLOR_NAMES[getColor(seat)]}`,
};
const GAME: Noun = { one: 'jogo', many: 'jogos', isMasculine: true };
/** "jogo", "luta" no tatame ou "disputa" no cabo */
export const getGameNoun = ({ sport }: GameRules) => sport.match ?? GAME;

/** Na luta, de que cor é a roupa do primeiro e a do segundo */
export const getSuitNames = ({ venue }: GameRules) => [venue === 'judo' ? 'branco' : 'vermelho', 'azul'];

/** Nos jogos a vez é o jogo, e cada lugar é um lado: 1 e 2 são os dois da quadra 1 */
function getGameText(fields: CampoModelo[]): PlanText {
  const rules = readGameRules(fields);
  if (!rules) return HEAT_TEXT;
  const { one, isMasculine } = rules.sport.place;
  return { turn: getGameNoun(rules), getLane: lane => `${one} ${Math.ceil(lane / 2)}`, isLaneMasculine: isMasculine };
}

/** O que muda de uma modalidade para outra sai das regras gravadas. Sem nada aqui, valem bateria e raia. */
const PLAN_TEXTS: Partial<Record<TemplateKind, (fields: CampoModelo[]) => PlanText>> = {
  race: fields => WAVE_VENUES.includes(getSavedVenue(fields) ?? '') ? WAVE_TEXT : HEAT_TEXT,
  attempts: () => GROUP_TEXT,
  height: () => GROUP_TEXT,
  rounds: fields => getTargetText(readTargetRules(fields, (getSavedVenue(fields) as RoundVenue | undefined) ?? null)),
  criteria: fields => getOrderText(getSavedVenue(fields)),
  chess: () => CHESS_TEXT,
  games: getGameText,
};

export const getPlanText = (fields: CampoModelo[]): PlanText => {
  const kind = getRulesKind(fields);
  return (kind && PLAN_TEXTS[kind]?.(fields)) ?? HEAT_TEXT;
};

export const toSentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const countNoun = (count: number, { one, many }: Noun) => `${count} ${count === 1 ? one : many}`;

/** "do jogo", "da quadra" */
export const ofNoun = ({ one, isMasculine }: Noun) => `${isMasculine ? 'do' : 'da'} ${one}`;

const PEOPLE: Noun = { one: 'pessoa', many: 'pessoas' };
const TEAMS: Noun = { one: 'equipe', many: 'equipes' };
export const countEntrants = (count: number, isTeam: boolean) => countNoun(count, isTeam ? TEAMS : PEOPLE);

/** "bateria 2" */
export const describeTurn = ({ turn }: PlanText, heat: number) => heat === FINAL_HEAT ? 'final' : `${turn.one} ${heat}`;

/** "bateria 2, raia 4". Com uma vez só, não precisa dizer qual. */
export const describePlace = (text: PlanText, { heat, lane }: { heat: number | null; lane: number | null }, turnCount: number) =>
  [
    heat !== null && (turnCount > 1 || heat === FINAL_HEAT || lane === null) && describeTurn(text, heat),
    lane !== null && text.getLane(lane),
  ].filter(Boolean).join(', ');
