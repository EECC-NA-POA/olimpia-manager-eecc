import { isOpenWater, isSwimming } from '../templates/race';
import type { VenueOption } from './venue';
import { t } from '@/i18n/t';

export type RaceVenue = 'track' | 'road' | 'pool' | 'trail' | 'walk' | 'bike' | 'open';

const has = (pattern: RegExp) => (name: string) => pattern.test(name);
/** Vale o primeiro que o nome disser: "Travessia a nado" é água aberta antes de ser piscina */
const HINTS: [RaceVenue, (name: string) => boolean][] = [
  ['open', isOpenWater],
  ['bike', has(/cicl|\bbike|\bbici|\bpedal|\bmtb\b/)],
  ['trail', has(/trilha/)],
  ['walk', has(/caminhada|marcha/)],
  ['pool', isSwimming],
  ['road', has(/\brua\b|rustica|maratona|\bkm\b|\d\s*k\b|milha/)],
  // 4x50 tem na pista e na piscina, e "Corrida" pode ser em qualquer lugar: aí a tela pergunta
  ['track', has(/corrida.*\d\s*m|\brasos?\b|barreira|\bpista\b|atletismo|velocidade|\d\s*x\s*(?!25\b|50\b)\d{2,}|\b(?!25\b|50\b)\d{2,5}\s*m(etros)?\b/)],
];
const LABELS: [RaceVenue, string][] = [
  ['track', t('Pista')], ['road', t('Rua')], ['pool', t('Piscina')], ['trail', t('Trilha')], ['walk', t('Caminhada')], ['bike', t('Ciclismo')], ['open', t('Travessia')],
];

/** Na ordem em que a pergunta mostra */
export const raceVenues = LABELS.map(([venue, label]): VenueOption<RaceVenue> => ({
  venue, label, isIn: name => HINTS.find(([, isIn]) => isIn(name))?.[0] === venue,
}));
