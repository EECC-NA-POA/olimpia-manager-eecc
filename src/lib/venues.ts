import type { TemplateKind } from './scoringTemplates';
import { isLongRace, isSwimming } from './templates/race';
import { normalizeText } from './text';

export type RaceVenue = 'pool' | 'track' | 'road';
export type AttemptVenue = 'sand' | 'triple' | 'bar' | 'sector' | 'shot' | 'cage';
export type RoundVenue = 'target' | 'bowling';
export type CriteriaVenue = 'stage' | 'mic' | 'poem';
export type GameVenue = 'volley' | 'beach' | 'futsal' | 'pitch' | 'table' | 'chess';
/** O lugar em que a modalidade acontece. Cada um tem o seu desenho, em `src/components/venue/`. */
export type Venue = RaceVenue | AttemptVenue | RoundVenue | CriteriaVenue | GameVenue;

interface VenueOption {
  venue: Venue;
  label: string;
  /** `name`: o nome da modalidade, sem acento e em minúsculas */
  isIn: (name: string) => boolean;
}

const named = (venue: Venue, label: string, pattern: RegExp): VenueOption => ({ venue, label, isIn: name => pattern.test(name) });

/** Os lugares de cada jeito de ganhar, na ordem em que o nome é conferido: "Futevôlei" é areia antes de ser quadra */
export const VENUES: Record<TemplateKind, VenueOption[]> = {
  race: [
    { venue: 'pool', label: 'Piscina', isIn: isSwimming },
    { venue: 'road', label: 'Rua ou trilha', isIn: isLongRace },
    { venue: 'track', label: 'Pista', isIn: () => true },
  ],
  attempts: [
    named('triple', 'Salto triplo', /triplo/),
    named('bar', 'Salto em altura', /altura|\bvara\b/),
    named('sand', 'Salto em distância', /salto/),
    named('sector', 'Dardo ou pelota', /dardo|pelota/),
    named('shot', 'Peso', /^(?!.*levanta).*\bpeso\b/),
    named('cage', 'Disco ou martelo', /disco|martelo/),
  ],
  rounds: [
    named('bowling', 'Boliche', /boliche/),
    named('target', 'Arco ou tiro ao alvo', /\barco|\btiro|\balvo/),
  ],
  criteria: [
    named('mic', 'Declamação ou canto', /declama|oratoria|falad|\bcant|canto|coral|music|recital/),
    named('poem', 'Texto escrito', /poesia|poema|redacao|\bconto|literari|cronica/),
    named('stage', 'Palco', /danca|ginastica|teatro/),
  ],
  games: [
    named('table', 'Tênis de mesa', /tenis de mesa|ping/),
    named('beach', 'Vôlei de areia', /futevolei|volei.*(areia|praia)/),
    named('volley', 'Vôlei', /vol[ei]i/),
    named('futsal', 'Futsal', /futsal/),
    named('pitch', 'Futebol', /futebol(?!.*(areia|praia|mesa|botao))/),
    named('chess', 'Xadrez ou dama', /xadrez|\bdamas?\b/),
  ],
};

/** Nulo quando o nome não diz: o lugar errado confunde mais do que ajuda */
export function guessVenue(name: string, kind: TemplateKind | null): Venue | null {
  if (!kind) return null;
  const text = normalizeText(name);
  return VENUES[kind].find(({ isIn }) => isIn(text))?.venue ?? null;
}
