import type { AttemptVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, type Mini } from './mini';

const footprints = (x: number, y = 22) => <g fill={M.footprint}><ellipse cx={x} cy={y} rx="4.500" ry="2" /><ellipse cx={x} cy={y + 5.5} rx="4.500" ry="2" /></g>;
const pit = (x: number) => <rect x={x} y="7" width={61 - x} height="34" rx="2" fill={M.sand} stroke="#F8F1DD" strokeWidth="1.500" />;
const sector = (
  <>
    <path d="M9 24L64 5V43Z" fill="#fff" opacity=".18" />
    <path d="M9 24L66 4.300M9 24L66 43.700" stroke="#fff" strokeWidth="2" />
    <path d="M35 15.500Q38 24 35 32.500M51 10Q55.500 24 51 38" fill="none" stroke="#fff" strokeWidth="1.200" opacity=".8" />
  </>
);

/** Saltos e lançamentos */
export const attemptsMinis: Record<AttemptVenue, Mini> = {
  sand: grass => <>{grass}<rect y="15" width="24" height="18" fill={M.track} /><rect x="22" y="14" width="4" height="20" fill="#fff" />{pit(28)}{footprints(46)}</>,
  triple: grass => <>{grass}<rect y="15" width="38" height="18" fill={M.track} /><rect x="5" y="14" width="4" height="20" fill="#fff" /><g fill="#fff"><ellipse cx="18" cy="21" rx="4" ry="2" /><ellipse cx="29" cy="27" rx="4" ry="2" /></g>{pit(37)}{footprints(50)}</>,
  bar: grass => <><Floor color={M.deck} /><g transform="translate(0 42)">{grass}</g><rect x="13" y="31" width="38" height="11" rx="2" fill={M.mat} /><path d="M14 6V42M50 6V42" stroke={M.deep} strokeWidth="3" /><path d="M13 14H51" stroke={M.focus} strokeWidth="3.500" /></>,
  sector: grass => <>{grass}{sector}<path d="M0 17H9M0 31H9M9 15Q12 24 9 33" fill="none" stroke="#fff" strokeWidth="2" /><path d="M36 27L52 18" stroke={M.ink} strokeWidth="4" strokeLinecap="round" /><path d="M36 27L52 18" stroke={M.focus} strokeWidth="2.200" strokeLinecap="round" /></>,
  shot: grass => <>{grass}{sector}<circle cx="11" cy="24" r="8" fill={M.concrete} stroke="#fff" strokeWidth="1.500" /><path d="M16.500 17A9 9 0 0 1 16.500 31" fill="none" stroke="#fff" strokeWidth="4" /><circle cx="43" cy="22" r="5" fill={M.asphalt} stroke="#fff" strokeWidth="1.500" /></>,
  cage: grass => <>{grass}{sector}<circle cx="12" cy="24" r="6.500" fill={M.concrete} stroke="#fff" strokeWidth="1.500" /><path d="M23 9L9 6L2 15V33L9 42L23 39" fill="none" stroke="#fff" strokeWidth="2.200" strokeDasharray="2.500 1.800" /><ellipse cx="45" cy="21" rx="5.500" ry="4" fill={M.focus} stroke={M.ink} /></>,
};
