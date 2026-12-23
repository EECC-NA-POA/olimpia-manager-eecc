import type { ReactNode } from 'react';
import { HOLDING, SEATED } from './CourtPlayer';
import type { CourtArt } from './courts';
import { MATERIALS as M } from './materials';

interface TopProps {
  x: number;
  y: number;
  /** Canto redondo */
  r?: number;
  color: string;
  /** A grossura do tampo, embaixo */
  side: string;
}

/** O tampo visto de cima, no meio do quadro, com a grossura e a sombra dele */
const Top = ({ x, y, r = 8, color, side }: TopProps) => {
  const size = { x, width: 328 - 2 * x, height: 116 - 2 * y, rx: r };
  return <><rect {...size} y={y + 9} fill="#00000040" /><rect {...size} y={y + 5} fill={side} /><rect {...size} y={y} fill={color} /></>;
};

const PIPS: string[] = ['', 'M0 0h.01', 'M-3-3h.01M3 3h.01', 'M-3-3h.01M0 0h.01M3 3h.01', 'M-3-3h.01M3-3h.01M-3 3h.01M3 3h.01', 'M-3-3h.01M3-3h.01M0 0h.01M-3 3h.01M3 3h.01', 'M-3-3h.01M0-3h.01M3-3h.01M-3 3h.01M0 3h.01M3 3h.01'];
/** Uma pedra de dominó: onde está o meio dela, quanto está virada e os dois números */
const Tile = ({ at: [x, y, turn = 0], ends }: { at: [number, number, number?]; ends: [number, number] }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-13" y="-6.500" width="26" height="13" rx="2.500" fill="#FFFBEF" stroke={M.ink} strokeWidth="1" />
    <path d="M0-5V5" stroke={M.ink} strokeWidth="1" />
    {ends.map((count, index) => <path key={index} d={PIPS[count]} transform={`translate(${index === 0 ? -6.5 : 6.5} 0)`} stroke={M.ink} strokeWidth="2.700" strokeLinecap="round" />)}
  </g>
);

const SHAPES = {
  heart: 'M0 5.500C-10-.5-5.500-8 0-3.500C5.500-8 10-.5 0 5.500Z',
  diamond: 'M0-6.500L5 0L0 6.500L-5 0Z',
  spade: 'M0-6.500C9 .5 5.500 5.500 1 3L2.500 6.500H-2.500L-1 3C-5.500 5.500-9 .5 0-6.500Z',
  club: 'M-1 2.500A3.200 3.200 0 1 1-3-2.500A3.200 3.200 0 1 1 3-2.500A3.200 3.200 0 1 1 1 2.500L2.500 6.500H-2.500Z',
};
/** Uma carta de frente, com o naipe desenhado */
const Card = ({ at: [x, y, turn], suit }: { at: [number, number, number]; suit: keyof typeof SHAPES }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-9.500" y="-13" width="19" height="26" rx="2.500" fill="#fff" stroke={M.ink} strokeWidth=".8" />
    <path d={SHAPES[suit]} fill={suit === 'heart' || suit === 'diamond' ? M.red : M.ink} />
  </g>
);
/** As cartas na mão, de costas para quem vê */
const Fan = () => <>{[-24, 0, 24].map(turn => <rect key={turn} x="10" y="-2.500" width="7.500" height="5" rx=".8" fill="#1F5FA6" stroke="#fff" strokeWidth=".7" transform={`rotate(${turn})`} />)}</>;

const BALLS: [number, number, string][] = [[112, 44, '#CF3430'], [131, 76, '#F2C84B'], [152, 52, '#7A4B22'], [178, 70, '#2446A0'], [196, 42, '#DE5A92'], [214, 78, M.ink], [98, 72, '#fff']];
const Ball = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <><ellipse cx={x + 1} cy={y + 2} rx="5" ry="4.500" fill="#00000045" /><circle cx={x} cy={y} r="5" fill={color} /><circle cx={x - 1.5} cy={y - 1.8} r="1.300" fill="#ffffffb3" /></>
);
const Cue = () => <><path d="M-3 12L24 0" stroke={M.ink} strokeWidth="2.200" strokeLinecap="round" /><path d="M-3 12L24 0" stroke="#E2B97C" strokeWidth="1.300" strokeLinecap="round" /></>;

const AROUND = { players: [[70, 58]], pair: [[122, 17, 90], [122, 99, -90]], zoom: 1.5, scale: 1.7, half: null } satisfies Partial<CourtArt>;

/** As mesas vistas de cima. Tudo fica nos primeiros 112 do quadro: embaixo vão as placas. */
export const TABLES: Record<'snooker' | 'domino' | 'cards' | 'arm' | 'desk', CourtArt> = {
  snooker: {
    ...AROUND, floor: '#39424E', rim: '#1D242C', hole: '#1D242C', pose: HOLDING, gear: <Cue />,
    middle: (
      <>
        <Top x={72} y={10} color="#8A4B22" side="#4F2A12" />
        <rect x="80" y="18" width="168" height="80" rx="3" fill="#17804F" />
        {[84, 164, 244].flatMap(x => [22, 94].map(y => <circle key={`${x} ${y}`} cx={x} cy={x === 164 ? y - (58 - y) / 18 : y} r="6.500" fill={M.ink} />))}
        {BALLS.map(([x, y, color]) => <Ball key={`${x} ${y}`} x={x} y={y} color={color} />)}
      </>
    ),
    players: [[52, 58]], pair: [[52, 34], [52, 82]],
  },
  domino: {
    ...AROUND, floor: '#1F5560', rim: '#123740', hole: '#123740', pose: SEATED,
    middle: (
      <>
        <Top x={86} y={28} color={M.plank} side={M.leg} />
        <Tile at={[116, 48]} ends={[1, 4]} /><Tile at={[136, 48, 90]} ends={[4, 4]} /><Tile at={[156, 48]} ends={[4, 2]} /><Tile at={[183, 48]} ends={[2, 6]} /><Tile at={[203, 54.5, 90]} ends={[6, 3]} /><Tile at={[183, 71]} ends={[5, 3]} />
      </>
    ),
  },
  cards: {
    ...AROUND, floor: '#3B2430', rim: '#23131B', hole: '#23131B', pose: SEATED, gear: <Fan />,
    middle: (
      <>
        <Top x={84} y={26} r={32} color="#8A5A2C" side="#573514" />
        <rect x="90" y="32" width="148" height="52" rx="26" fill="#7D1F3B" />
        <Card at={[122, 58, -12]} suit="spade" /><Card at={[146, 56, 8]} suit="heart" /><Card at={[178, 60, -7]} suit="club" /><Card at={[203, 57, 14]} suit="diamond" />
      </>
    ),
  },
  arm: {
    ...AROUND, floor: '#30465C', rim: '#1A2938', hole: '#1A2938', scale: 3, pose: { arms: 'M1 6Q7 9 9 7M9 7L17.500 0M1-6Q5-9 9-6.500' },
    middle: <><Top x={130} y={24} color={M.plank} side={M.leg} /><rect x="138" y="72" width="20" height="16" rx="3" fill={M.red} /><rect x="170" y="28" width="20" height="16" rx="3" fill={M.red} /></>,
    players: [[112, 58]], pair: undefined,
  },
  desk: {
    ...AROUND, floor: '#5B6470', rim: '#383F48', hole: '#383F48', pose: SEATED,
    middle: <><Top x={86} y={28} r={14} color="#EFE3CB" side="#B9A27A" /><rect x="93" y="34" width="142" height="48" rx="10" fill="none" stroke="#D9C8A6" strokeWidth="2" /></>,
  },
};
