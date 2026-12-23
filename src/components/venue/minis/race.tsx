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

/** Uma figura de traço com contorno, para se ler em cima da pista e da água */
const Person = ({ color, limbs, body, hair }: { color: string; limbs: string; body: string; hair?: string }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {[{ stroke: M.ink, edge: 4 }, { stroke: color, edge: 0 }].map(({ stroke, edge }) => (
      <g key={stroke} stroke={stroke}>
        {hair && <path d={hair} strokeWidth={4 + edge} />}
        <path d={limbs} strokeWidth={5.5 + edge} />
        <path d={body} strokeWidth={10 + edge} />
      </g>
    ))}
  </g>
);
const PAPER = '#FFFDF6';
const RUNNER = { color: PAPER, limbs: 'M29 16l8 6.500L43 17M21 28l-7 6L4 33M21 28l11 2-2 9.500h4M28 16 18 20l-6-5.500', body: 'M28 17l-6 10M33 7h.01' };

/** Na pista, ela passa o bastão para ele */
export const relayMini: Mini = grass => (
  <>
    {raceMinis.track(grass)}
    <g transform="translate(1 9) scale(.7)">
      <Person {...RUNNER} hair="M29 4.500Q23 1 19.500 7" />
      <g transform="translate(41.500 0)"><Person {...RUNNER} /></g>
      <g fill="none" strokeLinecap="round"><path d="M42 20L56.500 12.500" stroke={M.ink} strokeWidth="9.500" /><path d="M42 20L56.500 12.500" stroke={M.focus} strokeWidth="6" /></g>
    </g>
  </>
);

/** Na piscina, um toca na borda e o outro já salta por cima */
export const relayPoolMini: Mini = grass => (
  <>
    {raceMinis.pool(grass)}
    <g transform="translate(9 3) scale(.7)">
      <Person color={PAPER} limbs="M6 47H20" body="M26 47h.01" />
      <Person color={M.focus} limbs="M6 9.500L21 12M38 18L54 30" body="M23 13L36 18M46 16h.01" />
    </g>
    <path d="M36 34q4 -3 8 0t8 0M36 40.500q4 -3 8 0t8 0" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" />
  </>
);
