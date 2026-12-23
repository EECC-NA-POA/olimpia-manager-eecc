import { named, type VenueOption } from './venue';

/** `mat`: o tablado. `poem`: trabalho escrito. `wall`: obra exposta. */
export type CriteriaVenue = 'mat' | 'wall' | 'mic' | 'stage' | 'poem';

/** Só "Poesia" ou "Poema" não diz se é falada ou escrita: aí a pergunta aparece */
export const criteriaVenues: VenueOption<CriteriaVenue>[] = [
  named('mat', 'Dança ou ginástica', /danca|ginastica|kata\b|coreografia/),
  named('wall', 'Desenho ou foto', /desenho|foto|pintura|escultura|artes (plasticas|visuais)/),
  named('mic', 'Declamação ou canto', /declama|oratoria|falad|recital|contacao|\bcant|coral|music/),
  named('stage', 'Teatro ou show', /teatro/),
  named('poem', 'Texto escrito', /escrit|redacao|\bconto|cronica|literari/),
];

/** O trabalho vai para os jurados, e ninguém se apresenta */
export const isWorkVenue = (venue: string | null | undefined) => venue === 'poem' || venue === 'wall';
