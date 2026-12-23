import type { ReactNode } from 'react';
import type { AttemptVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import type { Mini } from './mini';

const footprints = (x: number, y = 22) => <g fill={M.footprint}><ellipse cx={x} cy={y} rx="4.500" ry="2" /><ellipse cx={x} cy={y + 5.5} rx="4.500" ry="2" /></g>;
const pit = (x: number) => <rect x={x} y="7" width={61 - x} height="34" rx="2" fill={M.sand} stroke="#F8F1DD" strokeWidth="1.500" />;

/** O leque visto de cima, a partida e, grande, o que se lança: é o que se reconhece de longe */
const throwing = (x: number, a: number, b: number, start: ReactNode, object: ReactNode): Mini => grass => (
  <>
    {grass}
    <g transform="translate(1.143) scale(.8571)" fill="none" strokeLinecap="round">
      <path d={`M${x} ${28 - a}L76 ${28 - b}V${28 + b}L${x} ${28 + a}Z`} fill="#fff" opacity=".18" />
      {[0.42, 0.8].map(part => {
        const [arc, half] = [x + (76 - x) * part, a + (b - a) * part];
        return <path key={part} d={`M${arc - 0.2 * half} ${28 - half}Q${arc + 0.2 * half} 28 ${arc - 0.2 * half} ${28 + half}`} stroke="#fff" strokeWidth="1.500" opacity=".8" />;
      })}
      <path d={`M${x} ${28 - a}L76 ${28 - b}M${x} ${28 + a}L76 ${28 + b}`} stroke="#fff" strokeWidth="2.500" />
      {start}
      {object}
    </g>
  </>
);
const runway = <><path d="M-4 21h21v14H-4z" fill={M.track} /><path d="M17 17v4Q20 28 17 35v4" stroke="#fff" strokeWidth="3" /></>;
const cage = <><path d="M27 12L16 9L5 17V39L16 47L27 44" stroke="#fff" strokeWidth="2.600" strokeDasharray="3 3" strokeLinecap="butt" /><circle cx="14" cy="28" r="6" fill={M.concrete} stroke="#fff" strokeWidth="1.500" /></>;

/** Saltos e lançamentos */
export const attemptsMinis: Record<AttemptVenue, Mini> = {
  sand: grass => <>{grass}<rect y="15" width="24" height="18" fill={M.track} /><rect x="22" y="14" width="4" height="20" fill="#fff" />{pit(28)}{footprints(46)}</>,
  triple: grass => <>{grass}<rect y="15" width="38" height="18" fill={M.track} /><rect x="5" y="14" width="4" height="20" fill="#fff" /><g fill="#fff"><ellipse cx="18" cy="21" rx="4" ry="2" /><ellipse cx="29" cy="27" rx="4" ry="2" /></g>{pit(37)}{footprints(50)}</>,
  sector: throwing(18, 6, 23, runway, <><path d="M34 39L64 17" stroke={M.ink} strokeWidth="7" /><path d="M34 39L64 17" stroke={M.focus} strokeWidth="3.500" /><path d="M46.500 30L52 26" stroke="#fff" strokeWidth="3.500" strokeLinecap="butt" /></>),
  ball: throwing(18, 6, 23, runway, <><circle cx="50" cy="28" r="9.500" fill="#fff" stroke={M.ink} strokeWidth="2.500" /><path d="M44.500 21.500Q49 28 44.500 34.500M55.500 21.500Q51 28 55.500 34.500" stroke={M.focus} strokeWidth="2.200" /></>),
  shot: throwing(20, 3, 25, <><circle cx="12" cy="28" r="8" fill={M.concrete} stroke="#fff" strokeWidth="1.500" /><path d="M20 20Q25.500 28 20 36" stroke={M.ink} strokeWidth="6" /><path d="M20 20Q25.500 28 20 36" stroke="#fff" strokeWidth="3.500" /></>, <><circle cx="50" cy="28" r="10.500" fill={M.asphalt} stroke="#fff" strokeWidth="2" /><circle cx="46.500" cy="24.500" r="2.500" fill="#fff" /></>),
  cage: throwing(20, 2, 25, cage, <g transform="rotate(-20 50 28)"><ellipse cx="50" cy="28" rx="13" ry="7.500" fill={M.focus} stroke={M.ink} strokeWidth="2.500" /><ellipse cx="50" cy="28" rx="5" ry="3" fill={M.concrete} stroke={M.ink} strokeWidth="1.500" /></g>),
  hammer: throwing(20, 2, 25, <>{cage}<path d="M27 12L33 19M27 44L33 37" stroke="#fff" strokeWidth="3" /></>, <><path d="M57 33L45 18" stroke={M.ink} strokeWidth="3" /><path d="M45 18L38 16L43 10Z" stroke={M.focus} strokeWidth="3" strokeLinejoin="round" /><circle cx="58" cy="35" r="8" fill={M.asphalt} stroke="#fff" strokeWidth="2" /><circle cx="55.500" cy="32.500" r="2" fill="#fff" /></>),
};
