import type { RaceVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, LINES, type Mini } from './mini';

const ROAD = 'M-4 40C18 40 14 14 34 14S50 34 70 24';

/** Provas de tempo */
export const raceMinis: Record<RaceVenue, Mini> = {
  pool: () => <><Floor color={M.water} /><rect width="12" height="48" fill={M.tile} />{[6, 18, 30, 42].map(y => <rect key={y} x="3" y={y - 4} width="7" height="8" rx="2" fill={M.deep} />)}{[12, 24, 36].map(y => <path key={y} d={`M12 ${y}H64`} stroke="#fff" strokeWidth="2.500" strokeDasharray="4 3" />)}</>,
  track: () => <><Floor color={M.track} />{[0.75, 12, 24, 36, 47.25].map(y => <path key={y} d={`M0 ${y}H64`} {...LINES} />)}<path d="M15 0V48" stroke="#fff" strokeWidth="3" /></>,
  road: grass => <>{grass}<path d={ROAD} fill="none" stroke={M.asphalt} strokeWidth="13" /><path d={ROAD} fill="none" stroke="#fff" strokeWidth="1.600" strokeDasharray="5 4" /></>,
};

/** Uma turma na linha de largada e outra esperando */
export const wavesMini: Mini = grass => <>{grass}<path d="M40 4V44" stroke="#fff" strokeWidth="3" />{[9, 19, 29, 39].map(y => <circle key={y} cx="33" cy={y} r="3.600" fill={M.focus} stroke={M.ink} />)}{[9, 19, 29, 39].map(y => <circle key={y} cx="12" cy={y} r="3.600" fill="#fff" stroke={M.ink} />)}</>;
