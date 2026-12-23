import { named, type VenueOption } from './venue';

export type CriteriaVenue = 'stage' | 'mic' | 'poem';

export const criteriaVenues: VenueOption<CriteriaVenue>[] = [
  named('mic', 'Declamação ou canto', /declama|oratoria|falad|\bcant|canto|coral|music|recital/),
  named('poem', 'Texto escrito', /poesia|poema|redacao|\bconto|literari|cronica/),
  named('stage', 'Palco', /danca|ginastica|teatro/),
];
