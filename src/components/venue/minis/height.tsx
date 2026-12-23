import type { HeightVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, type Mini } from './mini';

/** Os postes, a barra e o colchão, de frente */
const posts = (bar: number, mat: number) => (
  <>
    <rect x="11" y={42 - mat} width="42" height={mat} rx="2" fill={M.mat} /><path d={`M11 ${46 - mat}H53`} stroke="#fff" strokeWidth="1.200" opacity=".6" />
    <path d={`M14 ${bar - 6}V43M50 ${bar - 6}V43`} stroke={M.deep} strokeWidth="3.500" />
    <path d={`M12 ${bar}H52`} stroke={M.ink} strokeWidth="5.500" /><path d={`M13 ${bar}H51`} stroke={M.focus} strokeWidth="3.500" /><path d={`M23 ${bar}h6M37 ${bar}h6`} stroke="#fff" strokeWidth="3.500" />
  </>
);

/** Salto em altura e com vara */
export const heightMinis: Record<HeightVenue, Mini> = {
  bar: grass => <><Floor color={M.deck} /><g transform="translate(0 41)">{grass}</g>{posts(19, 12)}</>,
  pole: grass => <><Floor color={M.deck} /><g transform="translate(0 41)">{grass}</g>{posts(11, 9)}<path d="M4 41Q36 34 31 3" fill="none" stroke={M.ink} strokeWidth="4" strokeLinecap="round" /><path d="M4 41Q36 34 31 3" fill="none" stroke="#F7B500" strokeWidth="2" strokeLinecap="round" /></>,
};
