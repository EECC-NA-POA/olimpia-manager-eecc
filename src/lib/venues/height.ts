import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

export type HeightVenue = 'bar' | 'pole';

export const heightVenues: VenueOption<HeightVenue>[] = [
  named('bar', t('Salta em altura'), /^(?!.*\bvara\b).*\baltura\b/),
  named('pole', t('Salta com vara'), /salto.*\bvara\b/),
];
