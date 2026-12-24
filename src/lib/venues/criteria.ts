import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

/** `mat`: o tablado da dança. `gym`: o da ginástica. `kata`: o tatame. `poem`: trabalho escrito. `wall`: obra exposta. */
export type CriteriaVenue = 'gym' | 'mat' | 'kata' | 'wall' | 'mic' | 'stage' | 'poem';

/** Só "Poesia" ou "Poema" não diz se é falada ou escrita: aí a pergunta aparece */
export const criteriaVenues: VenueOption<CriteriaVenue>[] = [
  named('gym', t('Ginástica'), /ginastica/),
  named('mat', t('Dança'), /danca|coreografia/),
  named('kata', t('Kata'), /katas?\b/),
  named('wall', t('Desenho ou foto'), /desenho|foto|pintura|escultura|artes (plasticas|visuais)/),
  named('mic', t('Declamação ou canto'), /declama|oratoria|falad|recital|contacao|\bcant|coral|music/),
  named('stage', t('Teatro ou show'), /teatro/),
  named('poem', t('Texto escrito'), /escrit|redacao|\bconto|cronica|literari/),
];

/** O trabalho vai para os jurados, e ninguém se apresenta */
export const isWorkVenue = (venue: string | null | undefined) => venue === 'poem' || venue === 'wall';
