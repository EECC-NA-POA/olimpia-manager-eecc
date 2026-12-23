import type { RaceVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, LINES, type Mini } from './mini';

const ROAD = 'M-4 40C18 40 14 14 34 14S50 34 70 24';

/** Provas de tempo */
export const raceMinis: Record<RaceVenue, Mini> = {
  pool: () => <><Floor color={M.water} /><rect width="12" height="48" fill={M.tile} />{[6, 18, 30, 42].map(y => <rect key={y} x="3" y={y - 4} width="7" height="8" rx="2" fill={M.deep} />)}{[12, 24, 36].map(y => <path key={y} d={`M12 ${y}H64`} stroke="#fff" strokeWidth="2.500" strokeDasharray="4 3" />)}</>,
  track: () => <><Floor color={M.track} />{[0.75, 12, 24, 36, 47.25].map(y => <path key={y} d={`M0 ${y}H64`} {...LINES} />)}<path d="M15 0V48" stroke="#fff" strokeWidth="3" /></>,
  road: grass => <>{grass}<path d={ROAD} fill="none" stroke={M.asphalt} strokeWidth="13" /><path d={ROAD} fill="none" stroke="#fff" strokeWidth="1.600" strokeDasharray="5 4" /></>,
  trail: grass => <>{grass}<path d={ROAD} fill="none" stroke={M.dirt} strokeWidth="13" /><path d="M9 8L17 25H1ZM36 23L45 42H27ZM56 -2L64 14H48Z" fill={M.deep} /></>,
  walk: grass => <>{grass}<path d={ROAD} fill="none" stroke={M.tile} strokeWidth="13" /><path d="M9 20V31M36 34V45M55 8V17" stroke={M.footprint} strokeWidth="3" />{[[9, 17, 7], [36, 32, 7.5], [55, 6, 6]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={M.deep} />)}</>,
  bike: () => <><Floor color={M.asphalt} /><path d="M0 43H64" stroke="#fff" strokeWidth="2.200" strokeDasharray="7 5" />{[18, 46].map(x => <circle key={x} cx={x} cy="27" r="8" fill="none" stroke="#fff" strokeWidth="2.600" />)}<path d="M18 27L26 16H40L46 27M26 16L31 27H18M31 27L40 16M37.500 13H43M23 13.500H28.500" fill="none" stroke={M.focus} strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" /></>,
  open: () => <><Floor color={M.water} />{[15, 33, 43].map(y => <path key={y} d={`M0 ${y}q5.300 -3.500 10.700 0t10.700 0t10.700 0t10.700 0t10.700 0t10.700 0`} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" />)}<path d="M6 27Q10 15 19 19" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" /><circle cx="22" cy="26" r="5.500" fill="#fff" stroke={M.ink} strokeWidth="1.200" /><circle cx="47" cy="23" r="8" fill={M.focus} stroke="#fff" strokeWidth="2.500" /></>,
};

/** Uma turma na linha de largada e outra esperando */
export const wavesMini: Mini = grass => <>{grass}<path d="M40 4V44" stroke="#fff" strokeWidth="3" />{[9, 19, 29, 39].map(y => <circle key={y} cx="33" cy={y} r="3.600" fill={M.focus} stroke={M.ink} />)}{[9, 19, 29, 39].map(y => <circle key={y} cx="12" cy={y} r="3.600" fill="#fff" stroke={M.ink} />)}</>;

/** Todo mundo atrás da mesma linha */
export const crowdMini: Mini = grass => <>{grass}<path d="M46 4V44" stroke="#fff" strokeWidth="3" />{[[39, 9], [39, 19], [39, 29], [39, 39], [28, 14], [28, 24], [28, 34], [17, 9], [17, 19], [17, 29], [17, 39]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.600" fill={M.focus} stroke={M.ink} />)}</>;

/** O bastão passando de uma mão para a outra */
export const relayMini: Mini = () => (
  <>
    <Floor color={M.track} />
    <path d="M0 8H64M0 40H64" stroke="#fff" strokeWidth="2" />
    <g fill="none" strokeLinecap="round">
      <path d="M-2 39L22 28M66 9L42 20" stroke="#FFFDF6" strokeWidth="11.500" />
      <path d="M-2 39L22 28" stroke="#2446A0" strokeWidth="7.500" /><path d="M66 9L42 20" stroke="#0B7A37" strokeWidth="7.500" />
      <path d="M17 31.500L47 16.500" stroke={M.ink} strokeWidth="8" /><path d="M17 31.500L47 16.500" stroke={M.focus} strokeWidth="5" />
    </g>
  </>
);

/** A fila atrás do bloco, e um na água */
export const relayPoolMini: Mini = () => (
  <>
    <Floor color={M.water} />
    <path d="M30 12H64M30 36H64" stroke="#fff" strokeWidth="2.200" strokeDasharray="4 3" />
    <rect width="30" height="48" fill={M.tile} /><rect x="26" y="13" width="5" height="22" fill={M.deep} />
    {[4.5, 12, 19.5].map(x => <circle key={x} cx={x} cy="24" r="3.400" fill={M.deep} />)}
    <path d="M46 24H60" stroke="#fff" strokeWidth="2.600" /><circle cx="38" cy="24" r="4.800" fill={M.focus} stroke={M.ink} strokeWidth="1.200" />
  </>
);
