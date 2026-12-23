import { named, type VenueOption } from './venue';

export type AttemptVenue = 'sand' | 'triple' | 'sector' | 'ball' | 'shot' | 'cage' | 'hammer';

export const attemptVenues: VenueOption<AttemptVenue>[] = [
  named('sand', 'Salta em distância', /^(?!.*triplo).*salto/),
  named('triple', 'Faz salto triplo', /triplo/),
  named('sector', 'Lança dardo', /dardo|vortex|foguete/),
  named('ball', 'Lança bola ou pelota', /pelota|\bbola/),
  named('shot', 'Arremessa peso', /^(?!.*levanta).*\bpeso\b/),
  named('cage', 'Lança disco', /\bdisco|frisbee/),
  named('hammer', 'Lança martelo', /martelo/),
];
