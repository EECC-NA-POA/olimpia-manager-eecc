import { named, type VenueOption } from './venue';

export type HeightVenue = 'bar' | 'pole';

export const heightVenues: VenueOption<HeightVenue>[] = [
  named('bar', 'Salta em altura', /^(?!.*\bvara\b).*\baltura\b/),
  named('pole', 'Salta com vara', /salto.*\bvara\b/),
];
