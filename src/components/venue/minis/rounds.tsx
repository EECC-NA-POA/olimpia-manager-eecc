import type { RoundVenue } from '@/lib/venues';
import { FaceArt } from '../TargetFace';
import { Floor, type Mini } from './mini';

/** O mesmo desenho grande, encolhido */
const small = (venue: RoundVenue) => <g transform="translate(10.500 1.500) scale(.49)"><FaceArt venue={venue} shots={[]} /></g>;

/** Alvos, pistas e postos */
export const roundsMinis: Record<RoundVenue, Mini> = {
  target: grass => <>{grass}{small('target')}</>,
  range: () => <><Floor color="#4A565D" />{small('range')}</>,
  bowling: () => <><Floor color="#3B2A1A" />{small('bowling')}</>,
  pegs: grass => <>{grass}{small('pegs')}</>,
};
