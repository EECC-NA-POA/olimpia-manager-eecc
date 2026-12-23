import type { CriteriaVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, type Mini } from './mini';

/** Onde o júri dá nota */
export const criteriaMinis: Record<CriteriaVenue, Mini> = {
  stage: () => <><Floor color={M.deep} /><path d="M32 -4L52 41H12Z" fill="#fff" opacity=".2" /><rect y="37" width="64" height="11" fill={M.woodDark} /><ellipse cx="32" cy="41" rx="18" ry="3.500" fill="#FFF1CF" /><path d="M0 0H17Q15 22 7 37H0ZM64 0H47Q49 22 57 37H64Z" fill="#9B1C2E" /><path d="M5.500 0Q5 20 2.500 37M11.500 0Q10 20 5 37M58.500 0Q59 20 61.500 37M52.500 0Q54 20 59 37" fill="none" stroke="#6E1220" strokeWidth="1.500" /></>,
  mic: () => <><Floor color={M.deep} /><path d="M32 0L52 48H12Z" fill="#fff" opacity=".16" /><rect x="27.500" y="7" width="9" height="15" rx="4.500" fill="#fff" /><path d="M23 18A9 9 0 0 0 41 18M32 27V42M25 42H39" fill="none" stroke="#fff" strokeWidth="2.400" /></>,
  mat: () => <><Floor color={M.deep} /><path d="M15 15H49L61 45H3Z" fill={M.mat} stroke="#fff" strokeWidth="2" /><path d="M12 25H52M8 35H56M26.500 16L22 44M37.500 16L42 44" stroke="#fff" opacity=".6" /></>,
  wall: () => <><Floor color="#EFE7DA" /><path d="M25 4H39" stroke="#4A3B2A" strokeWidth="3" /><rect x="12" y="10" width="40" height="31" fill="#CFE6F5" stroke="#4A3B2A" strokeWidth="4.500" /><circle cx="42" cy="18" r="3" fill="#F4C430" /><path d="M14.500 38.500L25 25L32 32L38 27L49.500 38.500Z" fill="#1E7A38" /></>,
  poem: () => <><Floor color={M.deep} /><rect x="14" y="4" width="36" height="44" fill="#fff" /><path d="M20 12H42M20 18H37M20 24H44M20 30H33" stroke={M.deep} strokeWidth="2.200" /></>,
};
