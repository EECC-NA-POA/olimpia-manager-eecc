import type { ReactNode } from 'react';
import type { GameVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, LINES, type Mini } from './mini';

const net = <path d="M32 3V45" stroke={M.ink} strokeWidth="2.5" />;
/** Em chão escuro, a rede precisa da borda branca para aparecer */
const brightNet = <><path d="M32 3V45" stroke="#fff" strokeWidth="4.5" />{net}</>;

interface CourtProps {
  /** Em volta */
  floor: string;
  color: string;
  lines: string;
}
/** Quadra de raquete vista de cima, com a rede no meio */
const Court = ({ floor, color, lines }: CourtProps) => (
  <><Floor color={floor} /><rect x="4" y="6" width="56" height="36" fill={color} /><path d={`M4 6H60V42H4Z${lines}`} {...LINES} />{brightNet}</>
);

/** A metade da esquerda e o espelho dela */
const Mirrored = ({ children }: { children: ReactNode }) => <>{children}<g transform="translate(64 0) scale(-1 1)">{children}</g></>;

/** Dois quimonos frente a frente, da cor de quem luta */
const Mat = ({ left }: { left: string }) => (
  <>
    <Floor color="#B3261E" /><rect x="11" y="3" width="42" height="42" fill="#F2C84B" />
    <path d="M21.5 3V45M32 3V45M42.5 3V45M11 13.5H53M11 24H53M11 34.5H53" stroke="#D9AC2B" />
    <rect x="13" y="13" width="17" height="22" rx="6" fill={left} stroke={M.ink} /><rect x="34" y="13" width="17" height="22" rx="6" fill="#2446A0" stroke={M.ink} />
    <path d="M17.5 13l4 8 4-8M38.5 13l4 8 4-8" fill="none" stroke="#C9CED3" strokeWidth="1.5" /><path d="M13 26H30M34 26H51" stroke={M.ink} strokeWidth="3.5" />
  </>
);

/** Bola com sombra e brilho */
const Ball = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => (
  <><circle cx={x + 1} cy={y + 2} r={r} fill="#00000045" /><circle cx={x} cy={y} r={r} fill={color} stroke={M.ink} strokeWidth=".9" /><circle cx={x - r / 3} cy={y - r / 3} r={r / 4} fill="#ffffffb3" /></>
);
const BOWLS: [number, number, string][] = [[20, 17, '#CF3430'], [23, 29, '#CF3430'], [45, 17, '#2446A0'], [42.5, 29, '#2446A0']];

/** As duas mãos fechadas uma na outra. Cada braço começa no cotovelo, ou antes dele. */
export const Grip = ({ left = 'M15 38', right = 'M49 38' }: { left?: string; right?: string }) => (
  <g fill="none" stroke={M.ink} strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round">
    <path d={`${left}L28 18${right}L36 18`} strokeWidth="12" /><path d={`${right}L36 18`} stroke="#8D5A3B" strokeWidth="9.500" /><path d={`${left}L28 18`} stroke="#E9B48A" strokeWidth="9.500" />
    <rect x="20.500" y="8" width="16" height="15" rx="6.500" fill="#E9B48A" /><path d="M33 8h4a6.500 6.500 0 0 1 6.500 6.500v2a6.500 6.500 0 0 1-6.500 6.500h-4z" fill="#8D5A3B" />
    <path d="M37 11.200H28.500M38 15.200H27.500M37 19.200H28.500" strokeWidth="4.800" /><path d="M39 11.200H28.500M39 15.200H27.500M39 19.200H28.500" stroke="#8D5A3B" strokeWidth="3" /><path d="M39.500 12.500V18" stroke="#8D5A3B" strokeWidth="6" />
  </g>
);

/** Quadras, mesas e tabuleiros */
export const gamesMinis: Record<GameVenue, Mini> = {
  volley: () => <><Floor color="#A9C9E8" /><rect x="5" y="6" width="54" height="36" fill="#1F5FA6" /><rect x="23" y="6" width="18" height="36" fill="#2D72BF" /><path d="M5 6H59V42H5ZM23 6V42M41 6V42" {...LINES} />{brightNet}</>,
  beach: () => <><Floor color={M.sand} /><rect x="5" y="6" width="54" height="36" fill="none" stroke={M.mat} strokeWidth="2.200" />{net}</>,
  futsal: () => (
    <>
      <Floor color={M.track} /><rect x="4" y="5" width="56" height="38" fill="#1F7A55" />
      <path d="M4 13A11 11 0 0 1 4 35ZM60 13A11 11 0 0 0 60 35Z" fill="#186345" /><path d="M4 5H60V43H4ZM32 5V43M4 13A11 11 0 0 1 4 35M60 13A11 11 0 0 0 60 35" {...LINES} /><circle cx="32" cy="24" r="6" {...LINES} />
    </>
  ),
  pitch: grass => <>{grass}<path d="M4 5H60V43H4ZM32 5V43M4 13H14V35H4M60 13H50V35H60" {...LINES} /><circle cx="32" cy="24" r="7" {...LINES} /></>,
  beachSoccer: () => (
    <>
      <Floor color={M.sand} /><rect x="6" y="5" width="52" height="38" fill="none" stroke={M.mat} strokeWidth="2.200" />
      <Mirrored><path d="M5 15H1V33H5" fill="#ffffff80" stroke="#fff" strokeWidth="2.500" /></Mirrored>
      <ellipse cx="33.500" cy="27" rx="10" ry="9.500" fill="#00000033" /><circle cx="32" cy="24" r="10" fill="#fff" stroke={M.ink} strokeWidth="1.500" />
      <path d="M32 19l4.800 3.500-1.800 5.600h-6l-1.800-5.600z" fill={M.ink} /><path d="M32 19V14.500M36.800 22.500l4.400-1.500M35 28.100l2.600 3.700M29 28.100l-2.600 3.700M27.200 22.500l-4.400-1.500" stroke={M.ink} strokeWidth="1.300" />
    </>
  ),
  basket: () => (
    <>
      <Floor color="#8A3B22" /><rect x="4" y="5" width="56" height="38" fill={M.wood} />
      <Mirrored><rect x="4" y="17" width="12" height="14" fill="#8A3B22" /><path d="M4 17H16V31H4M4 8H8A16 16 0 0 1 8 40H4" {...LINES} stroke={M.ink} /></Mirrored>
      <path d="M4 5H60V43H4ZM32 5V43" {...LINES} stroke={M.ink} /><circle cx="32" cy="24" r="5" {...LINES} stroke={M.ink} />
    </>
  ),
  handball: () => (
    <>
      <Floor color={M.deck} /><rect x="4" y="5" width="56" height="38" fill="#0F7485" />
      <Mirrored><path d="M4 12A12 12 0 0 1 4 36Z" fill="#F0C23A" stroke={M.line} strokeWidth="1.8" /></Mirrored><path d="M4 5H60V43H4ZM32 5V43" {...LINES} />
    </>
  ),
  dodgeball: () => (
    <>
      <Floor color={M.asphalt} /><rect x="4" y="5" width="56" height="38" fill={M.concrete} />
      <Mirrored><path d="M4 13L13 5M4 22L13 14M4 31L13 23M4 40L13 32M8 43L13 39" stroke="#87949B" strokeWidth="2" /><path d="M13 5V43" {...LINES} stroke={M.ink} /></Mirrored>
      <path d="M4 5H60V43H4ZM32 5V43" {...LINES} stroke={M.ink} /><circle cx="32" cy="24" r="5" fill={M.red} stroke="#fff" strokeWidth="1.5" />
    </>
  ),
  bocce: grass => (
    <>
      {grass}<rect y="8" width="64" height="33" fill="#6E4520" /><rect y="7" width="64" height="31" fill="#A56E38" /><rect y="11" width="64" height="23" fill="#DDA66A" />
      {BOWLS.map(([x, y, color]) => <Ball key={`${x}${y}`} x={x} y={y} r={5.6} color={color} />)}<Ball x={33} y={23} r={3.2} color="#fff" />
    </>
  ),
  field: () => (
    <>
      <Floor color="#4A5A6B" /><rect x="7" y="8" width="50" height="32" fill="#5B6E82" /><path d="M7 8H57V40H7Z" {...LINES} /><path d="M32 8V40" {...LINES} strokeDasharray="4 3.200" strokeDashoffset="-2" />
      {[7, 32, 57].flatMap(x => [8, 40].map(y => <g key={`${x}${y}`}><circle cx={x} cy={y} r="4.500" fill="#F2C84B" stroke={M.ink} /><circle cx={x} cy={y} r="1.900" fill="#fff" /></g>))}
    </>
  ),
  tug: grass => (
    <>
      {grass}<rect y="13" width="64" height="22" fill={M.sandDark} />
      <path d="M3 24H61" stroke="#5A3A17" strokeWidth="3" />
      <Mirrored>{[8, 15, 22].map(x => <circle key={x} cx={x} cy="24" r="3.2" fill={M.deep} stroke="#fff" />)}</Mirrored>
      <rect x="30" y="16" width="4" height="16" fill={M.red} stroke="#fff" />
    </>
  ),
  table: () => <><Floor color={M.deck} /><rect x="5" y="9" width="54" height="30" fill="#0E5A95" stroke="#fff" strokeWidth="2" /><path d="M5 24H59" stroke="#fff" strokeWidth="1" />{net}</>,
  tennis: () => (
    <>
      <Court floor="#8A3B22" color={M.track} lines="M4 11H60M4 37H60M17 11V37M47 11V37M17 24H47" />
      <circle cx="15" cy="32" r="10" fill="#D7F04A" stroke={M.ink} /><path d="M8.5 24.5a10 10 0 0 1 0 15M21.5 24.5a10 10 0 0 0 0 15" {...LINES} />
    </>
  ),
  badminton: () => (
    <>
      <Court floor="#0A5446" color="#0F7564" lines="M4 9.5H60M4 38.5H60M24 6V42M40 6V42" />
      <g transform="translate(4 20)" stroke={M.ink}>
        <path d="M2 2l5 2 5-2 5 2 5-2-6 14H8z" fill="#fff" /><path d="M7 4l3 12M12 2v14M17 4l-3 12" /><path d="M8 16h8a4 6 0 0 1-8 0z" fill="#F2C84B" />
      </g>
    </>
  ),
  peteca: () => (
    <>
      <Court floor="#46377A" color="#5E4B9A" lines="M4 11H60M4 37H60" />
      <g transform="translate(4 20)" stroke={M.ink}><path d="M12 16L3 3l6 4 3-6 3 6 6-4z" fill="#fff" /><path d="M4 16h16l-3 7H7z" fill="#F2C84B" /></g>
    </>
  ),
  paddle: () => (
    <>
      <Floor color={M.sand} /><rect x="5" y="6" width="54" height="36" fill="none" stroke={M.mat} strokeWidth="2.2" />{net}
      <g transform="translate(4 20)" strokeLinecap="round">
        <path d="M12 17v6" stroke={M.deep} strokeWidth="4.5" /><path d="M12 1c6 0 9 4 9 8 0 5-5 6-6 9H9c-1-3-6-4-6-9 0-4 3-8 9-8z" fill={M.deep} stroke="#fff" />
        <path d="M8 7h.01M12 6h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01" stroke="#fff" strokeWidth="2.6" />
      </g>
    </>
  ),
  judo: () => <Mat left="#fff" />,
  tatami: () => <Mat left="#CF3430" />,
  wrestling: () => (
    <>
      <Floor color="#2446A0" /><circle cx="32" cy="24" r="21" fill="#F2C84B" stroke="#B3261E" strokeWidth="5" />
      <path d="M17 14h3v6h6v-6h3v20H17z" fill="#CF3430" stroke={M.ink} /><path d="M35 14h3v6h6v-6h3v20H35z" fill="#2446A0" stroke={M.ink} />
    </>
  ),
  snooker: () => (
    <>
      <Floor color="#8A4B22" /><rect x="5" y="5" width="54" height="38" fill="#0F6A40" /><rect x="7.500" y="7.500" width="49" height="33" fill="#17804F" />
      {[7, 32, 57].flatMap(x => [7, 41].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="4.200" fill={M.ink} />))}
      {[[19, 25, '#fff'], [35, 18, '#CF3430'], [46, 24, '#F2C84B'], [34, 31, '#2446A0']].map(([x, y, color]) => <Ball key={color} x={x as number} y={y as number} r={4.6} color={color as string} />)}
    </>
  ),
  domino: () => (
    <>
      <Floor color={M.plank} /><path d="M4 6H26M38 5H60M5 43H20M34 44H58" stroke="#8F5A28" strokeWidth="1.500" strokeLinecap="round" />
      <rect x="8" y="14.500" width="48" height="24" rx="4" fill="#00000045" />
      <rect x="8" y="11.500" width="48" height="24" rx="4" fill="#FFFBEF" stroke={M.ink} strokeWidth="1.500" /><path d="M32 14V33" stroke={M.ink} strokeWidth="1.500" />
      <path d="M14.500 17.500h.01M25.500 17.500h.01M20 23.500h.01M14.500 29.500h.01M25.500 29.500h.01M38.500 17.500h.01M44 23.500h.01M49.500 29.500h.01" stroke={M.ink} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  cards: () => (
    <>
      <Floor color="#8A2342" />
      {[{ at: 'translate(22.500 24.500) rotate(-12)', shape: 'M0-9C13 1.500 8 8 2 4.500L4 9.500H-4L-2 4.500C-8 8-13 1.500 0-9Z', color: M.ink }, { at: 'translate(41.500 24) rotate(11)', shape: 'M0 8C-14-.5-8-11.500 0-5C8-11.500 14-.5 0 8Z', color: '#CF2027' }].map(({ at, shape, color }) => (
        <g key={at} transform={at}><rect x="-10" y="-13.500" width="22" height="31" rx="3" fill="#00000045" /><rect x="-11" y="-16" width="22" height="31" rx="3" fill="#fff" stroke={M.ink} /><path d={shape} fill={color} /></g>
      ))}
    </>
  ),
  // De frente, e não de cima: assim os dois braços formam o desenho que todo mundo conhece
  arm: () => (
    <>
      <Floor color="#30465C" /><rect y="37" width="64" height="11" fill={M.plank} /><path d="M0 37.800H64" stroke="#ffffff38" strokeWidth="1.500" />
      <Grip left="M-2 44L15 38" right="M66 44L49 38" /><g strokeWidth="10" strokeLinecap="round"><path d="M-2 44L13 38.300" stroke="#CF3430" /><path d="M66 44L51 38.300" stroke="#2446A0" /></g>
    </>
  ),
  desk: () => (
    <>
      <Floor color="#5B6470" /><path d="M19 7.500h9M36 7.500h9M19 41.500h9M36 41.500h9" stroke="#7A4B22" strokeWidth="6" strokeLinecap="round" />
      <rect x="9" y="13.500" width="46" height="24" rx="6" fill="#00000040" /><rect x="9" y="12" width="46" height="24" rx="6" fill="#A9834A" /><rect x="9" y="10" width="46" height="23" rx="6" fill="#E8CE9E" /><path d="M9.500 17.700H54.500M9.500 25.300H54.500" stroke="#CFAE74" />
    </>
  ),
  chess: () => <><Floor color="#F2E3C6" />{Array.from({ length: 24 }, (_, index) => (index % 6 + Math.floor(index / 6)) % 2 === 1 && <rect key={index} x={(index % 6) * 10.67} y={Math.floor(index / 6) * 12} width="10.670" height="12" fill="#6D4C2E" />)}</>,
};
