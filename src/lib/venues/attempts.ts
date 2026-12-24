import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

export type AttemptVenue = 'sand' | 'triple' | 'sector' | 'ball' | 'shot' | 'cage' | 'hammer';

export const attemptVenues: VenueOption<AttemptVenue>[] = [
  named('sand', t('Salta em distância'), /^(?!.*triplo).*salto/),
  named('triple', t('Faz salto triplo'), /triplo/),
  named('sector', t('Lança dardo'), /dardo|vortex|foguete/),
  named('ball', t('Lança bola ou pelota'), /pelota|\bbola/),
  named('shot', t('Arremessa peso'), /^(?!.*levanta).*\bpeso\b/),
  named('cage', t('Lança disco'), /\bdisco|frisbee/),
  named('hammer', t('Lança martelo'), /martelo/),
];
