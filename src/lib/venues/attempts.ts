import { named, type VenueOption } from './venue';

export type AttemptVenue = 'sand' | 'triple' | 'bar' | 'sector' | 'shot' | 'cage';

export const attemptVenues: VenueOption<AttemptVenue>[] = [
  named('triple', 'Salto triplo', /triplo/),
  named('bar', 'Salto em altura', /altura|\bvara\b/),
  named('sand', 'Salto em distância', /salto/),
  named('sector', 'Dardo ou pelota', /dardo|pelota/),
  named('shot', 'Peso', /^(?!.*levanta).*\bpeso\b/),
  named('cage', 'Disco ou martelo', /disco|martelo/),
];
