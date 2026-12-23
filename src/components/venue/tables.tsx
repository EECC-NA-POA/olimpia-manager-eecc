import type { ReactNode } from 'react';
import { AIMING, GRIPPING, SEATED } from './CourtPlayer';
import type { CourtArt } from './courts';
import { MATERIALS as M } from './materials';
import { Grip } from './minis/games';

interface TopProps {
  /** Onde começa, em cima e à esquerda. O outro canto é igual, em volta do meio. */
  x: number;
  y: number;
  /** Canto redondo */
  r?: number;
  color: string;
  /** A grossura do tampo, embaixo */
  side: string;
  children?: ReactNode;
}

/** O tampo visto de cima, com a sombra, a grossura e a luz na beira */
const Top = ({ x, y, r = 8, color, side, children }: TopProps) => {
  const size = { x, width: 328 - 2 * x, height: 116 - 2 * y, rx: r };
  return (
    <>
      <rect {...size} y={y + 10} fill="#00000040" /><rect {...size} y={y + 5} fill={side} /><rect {...size} y={y} fill={color} />
      {children}
      <rect {...size} x={x + 1} y={y + 1} width={size.width - 2} height={size.height - 2} rx={r - 1} fill="none" stroke="#ffffff38" strokeWidth="1.500" />
    </>
  );
};
/** O mesmo tampo na faixa do grupo, de ponta a ponta */
const Band = ({ color, side, children }: Pick<TopProps, 'color' | 'side' | 'children'>) => (
  <><path d="M-500 46H500" stroke={side} strokeWidth="92" /><path d="M-500 42.500H500" stroke={color} strokeWidth="85" />{children}<path d="M-500 1H500" stroke="#ffffff38" strokeWidth="2" /></>
);
/** Os veios da madeira */
const GRAIN = <path d="M96 37H150M168 37H214M110 79H128M146 79H232M92 58H104M222 58H236" stroke="#8F5A28" strokeWidth="1.300" strokeLinecap="round" opacity=".6" />;

const PIPS: string[] = ['', 'M0 0h.01', 'M-3-3h.01M3 3h.01', 'M-3-3h.01M0 0h.01M3 3h.01', 'M-3-3h.01M3-3h.01M-3 3h.01M3 3h.01', 'M-3-3h.01M3-3h.01M0 0h.01M-3 3h.01M3 3h.01', 'M-3.200-3h.01M0-3h.01M3.200-3h.01M-3.200 3h.01M0 3h.01M3.200 3h.01'];
/** Uma pedra de dominó: onde está o meio dela, quanto está virada e os dois números */
const Tile = ({ at: [x, y, turn = 0], ends }: { at: [number, number, number?]; ends: [number, number] }) => (
  <>
    <rect x="-13" y="-6.500" width="26" height="13" rx="2.500" fill="#00000045" transform={`translate(${x + 1} ${y + 2.5}) rotate(${turn})`} />
    <g transform={`translate(${x} ${y}) rotate(${turn})`} stroke={M.ink}>
      <rect x="-13" y="-6.500" width="26" height="13" rx="2.500" fill="#FFFBEF" />
      <path d="M0-4.500V4.500" />
      {ends.map((count, index) => <path key={index} d={PIPS[count]} transform={`translate(${index === 0 ? -6.5 : 6.5} 0)`} strokeWidth="2.600" strokeLinecap="round" />)}
    </g>
  </>
);
/** As pedras em pé na frente de cada um, vistas de cima */
const Rack = () => <>{[-7.2, -3.6, 0, 3.6, 7.2].map(y => <rect key={y} x={13 - Math.abs(y) / 6} y={y - 1.6} width="2.800" height="3.200" rx=".6" fill="#FFFBEF" stroke={M.ink} strokeWidth=".6" />)}</>;

const SHAPES = {
  heart: 'M0 5.500C-10-.5-5.500-8 0-3.500C5.500-8 10-.5 0 5.500Z',
  diamond: 'M0-6.500L5 0L0 6.500L-5 0Z',
  spade: 'M0-6.500C9 .5 5.500 5.500 1 3L2.500 6.500H-2.500L-1 3C-5.500 5.500-9 .5 0-6.500Z',
  club: 'M-1 2.500A3.200 3.200 0 1 1-3-2.500A3.200 3.200 0 1 1 3-2.500A3.200 3.200 0 1 1 1 2.500L2.500 6.500H-2.500Z',
};
/** Uma carta de frente, com o naipe desenhado */
const Card = ({ at: [x, y, turn], suit }: { at: [number, number, number]; suit: keyof typeof SHAPES }) => (
  <>
    <rect x="-9.500" y="-13" width="19" height="26" rx="2.500" fill="#00000050" transform={`translate(${x + 1} ${y + 2.5}) rotate(${turn})`} />
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect x="-9.500" y="-13" width="19" height="26" rx="2.500" fill="#fff" stroke={M.ink} strokeWidth=".8" />
      <path d={SHAPES[suit]} fill={suit === 'heart' || suit === 'diamond' ? '#CF2027' : M.ink} transform="scale(1.150)" />
    </g>
  </>
);
/** As cartas na mão, de costas para quem vê */
const Fan = () => (
  <>
    {[-36, -12, 12, 36].map(turn => (
      <g key={turn} transform={`translate(5 0) rotate(${turn})`}>
        <rect x="4.500" y="-2.900" width="8.500" height="5.800" rx="1" fill="#fff" stroke={M.ink} strokeWidth=".5" /><rect x="5.500" y="-1.900" width="6.500" height="3.800" rx=".5" fill="#1F5FA6" />
      </g>
    ))}
  </>
);

const BALLS: [number, number, string][] = [[134, 36, '#CF3430'], [146, 78, '#F2C84B'], [160, 54, '#7A4B22'], [184, 72, '#2446A0'], [198, 40, '#DE5A92'], [218, 80, M.ink], [103, 60, '#fff']];
const Ball = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <><ellipse cx={x + 1.5} cy={y + 2.5} rx="5.800" ry="5.200" fill="#00000050" /><circle cx={x} cy={y} r="5.800" fill={color} /><circle cx={x - 1.8} cy={y - 2} r="1.500" fill="#ffffffb3" /></>
);
/** O taco, apontado para a mesa */
const Cue = () => (
  <>
    <path d="M-11 8.200L25 2.400" stroke={M.ink} strokeWidth="2.400" strokeLinecap="round" /><path d="M-11 8.200L2 6.100" stroke="#7A2E1D" strokeWidth="1.500" strokeLinecap="round" /><path d="M2 6.100L25 2.400" stroke="#EBCB94" strokeWidth="1.300" strokeLinecap="round" />
  </>
);

const AROUND = { players: [[74, 58]], pair: [[109, 17, 90], [109, 99, -90]], isAnySize: true, zoom: 1.45, scale: 1.7, half: null } satisfies Partial<CourtArt>;

/** As mesas vistas de cima. Tudo fica nos primeiros 112 do quadro: embaixo vão as placas. */
export const TABLES: Record<'snooker' | 'domino' | 'cards' | 'arm' | 'desk', CourtArt> = {
  snooker: {
    ...AROUND, zoom: 1.18, floor: '#39424E', rim: '#1D242C', hole: '#1D242C', pose: AIMING, gear: <Cue />,
    middle: (
      <>
        <Top x={70} y={8} color="#8A4B22" side="#4F2A12"><path d="M92 12.500h.01M116 12.500h.01M140 12.500h.01M188 12.500h.01M212 12.500h.01M236 12.500h.01M92 103.500h.01M116 103.500h.01M140 103.500h.01M188 103.500h.01M212 103.500h.01M236 103.500h.01" stroke="#F3E7C9" strokeWidth="2" strokeLinecap="round" /></Top>
        <rect x="79" y="17" width="170" height="82" rx="2" fill="#0F6A40" /><rect x="84" y="22" width="160" height="72" fill="#17804F" /><path d="M122 22V94M122 44A14 14 0 0 0 122 72" fill="none" stroke="#ffffff59" strokeWidth="1.500" />
        {[82, 164, 246].flatMap(x => [20, 96].map(y => <circle key={`${x} ${y}`} cx={x} cy={x === 164 ? (y === 20 ? 17 : 99) : y} r="6.500" fill={M.ink} />))}
        {BALLS.map(([x, y, color]) => <Ball key={`${x} ${y}`} x={x} y={y} color={color} />)}
      </>
    ),
    band: (
      <Band color="#8A4B22" side="#4F2A12">
        <path d="M-480 4H480M-480 81H480" stroke="#F3E7C9" strokeWidth="2" strokeLinecap="round" strokeDasharray="0 24" />
        <path d="M-500 42.500H500" stroke="#0F6A40" strokeWidth="69" /><path d="M-500 42.500H500" stroke="#17804F" strokeWidth="59" />
        <circle cy="9" r="7.500" fill={M.ink} /><circle cy="76" r="7.500" fill={M.ink} />
        <Ball x={-5} y={29} color="#CF3430" /><Ball x={4} y={43} color="#fff" /><Ball x={-4} y={57} color="#2446A0" />
      </Band>
    ),
    players: [[50, 58]], pair: [[50, 32], [50, 84]],
  },
  domino: {
    ...AROUND, floor: '#1F5560', rim: '#123740', hole: '#123740', pose: SEATED, gear: <Rack />,
    middle: (
      <>
        <Top x={86} y={28} color={M.plank} side={M.leg}>{GRAIN}</Top>
        <Tile at={[117, 52]} ends={[1, 4]} /><Tile at={[137, 52, 90]} ends={[4, 4]} /><Tile at={[157, 52]} ends={[4, 2]} /><Tile at={[184, 52]} ends={[2, 6]} /><Tile at={[204, 58.5, 90]} ends={[6, 3]} /><Tile at={[184, 72]} ends={[5, 3]} />
      </>
    ),
    band: <Band color={M.plank} side={M.leg}><path d="M-480 12H480M-450 77H450" stroke="#8F5A28" strokeWidth="1.300" strokeDasharray="54 18 24 30" opacity=".6" /><Tile at={[-6.5, 11.5]} ends={[6, 4]} /><Tile at={[0, 31, 90]} ends={[4, 1]} /><Tile at={[0, 57, 90]} ends={[1, 5]} /><Tile at={[6.5, 76.5]} ends={[5, 3]} /></Band>,
  },
  cards: {
    ...AROUND, floor: '#3B2430', rim: '#23131B', hole: '#23131B', pose: SEATED, gear: <Fan />,
    middle: (
      <>
        <Top x={84} y={26} r={32} color="#8A5A2C" side="#573514" />
        <rect x="90" y="32" width="148" height="52" rx="26" fill="#6B1730" /><rect x="91.500" y="34" width="145" height="49" rx="24.500" fill="#8A2342" />
        <Card at={[133, 59, -10]} suit="spade" /><Card at={[153, 56, 7]} suit="heart" /><Card at={[175, 60, -6]} suit="club" /><Card at={[196, 57, 12]} suit="diamond" />
      </>
    ),
    band: <Band color="#8A5A2C" side="#573514"><path d="M-500 42.500H500" stroke="#6B1730" strokeWidth="71" /><path d="M-500 43.500H500" stroke="#8A2342" strokeWidth="67" /><Card at={[-.5, 28, -8]} suit="spade" /><Card at={[.5, 58, 7]} suit="heart" /></Band>,
  },
  arm: {
    ...AROUND, floor: '#30465C', rim: '#1A2938', hole: '#1A2938', scale: 3.1, pose: GRIPPING,
    middle: (
      <>
        <Top x={121} y={15} color={M.plank} side={M.leg} />
        {[0, 180].map(turn => (
          <g key={turn} transform={`rotate(${turn} 164 58)`}><rect x="126" y="72" width="32" height="24" rx="5" fill={M.red} stroke="#6E1212" strokeWidth="2" /><path d="M131 32H152" stroke={M.leg} strokeWidth="8" strokeLinecap="round" /><path d="M131 31H152" stroke={M.sandDark} strokeWidth="4" strokeLinecap="round" /></g>
        ))}
      </>
    ),
    // De frente, como na miniatura
    band: <><path d="M-500 81H500" stroke={M.leg} strokeWidth="22" /><path d="M-500 78H500" stroke={M.plank} strokeWidth="14" /><path d="M-29 72.500H-10M10 72.500H29" stroke={M.ink} strokeWidth="9" strokeLinecap="round" /><path d="M-29 72.500H-10M10 72.500H29" stroke={M.red} strokeWidth="6.500" strokeLinecap="round" /><g transform="translate(-36.800 26) scale(1.150)"><Grip /></g></>,
    players: [[110, 58]], pair: undefined,
  },
  desk: {
    ...AROUND, floor: '#5B6470', rim: '#383F48', hole: '#383F48', pose: SEATED,
    middle: <Top x={86} y={28} r={14} color="#E8CE9E" side="#A9834A"><path d="M87 43.500H241M87 58H241M87 72.500H241" stroke="#CFAE74" strokeWidth="1.500" /></Top>,
    band: <Band color="#E8CE9E" side="#A9834A"><path d="M-500 16H500M-500 43H500M-500 70H500" stroke="#CFAE74" strokeWidth="1.500" /></Band>,
  },
};
