import type { RoundVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, type Mini } from './mini';

const PINS = [[22, 8], [28.7, 8], [35.3, 8], [42, 8], [25.3, 15], [32, 15], [38.7, 15], [28.7, 22], [35.3, 22], [32, 29]];
const RINGS: [string, number][] = [['#fff', 21], ['#22262B', 17], ['#2E7FC2', 13], ['#D7352B', 9], ['#F4C430', 5]];

/** Alvos e pistas */
export const roundsMinis: Record<RoundVenue, Mini> = {
  target: grass => <>{grass}{RINGS.map(([color, r]) => <circle key={r} cx="32" cy="24" r={r} fill={color} />)}</>,
  bowling: () => <><Floor color="#3B2A1A" /><path d="M17 0H47L52 48H12Z" fill={M.wood} />{PINS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.800" fill="#fff" stroke={M.red} strokeWidth="1" />)}</>,
};
