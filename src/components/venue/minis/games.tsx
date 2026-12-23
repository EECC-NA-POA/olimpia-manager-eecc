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
  beachSoccer: () => <><Floor color={M.sand} /><path d="M2 17H8V31H2M62 17H56V31H62" fill="none" stroke="#fff" strokeWidth="3" /><path d="M2 17H8V31H2M62 17H56V31H62" fill="none" stroke={M.red} strokeWidth="3" strokeDasharray="4 4" /><circle cx="32" cy="24" r="9" fill="#fff" stroke={M.ink} strokeWidth="1.500" /><path d="M32 19.500l4.300 3.100-1.600 5h-5.400l-1.600-5z" fill={M.ink} /></>,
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
      {grass}<rect y="9" width="64" height="30" fill="#DDB07A" stroke="#8A5A2C" strokeWidth="4" />
      <circle cx="33" cy="24" r="3" fill="#fff" stroke={M.ink} />
      {[[21, 19, '#CF3430'], [24, 31, '#CF3430'], [44, 17, '#2446A0'], [43, 30, '#2446A0']].map(([x, y, color]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.500" fill={color as string} stroke={M.ink} />)}
    </>
  ),
  field: () => <><Floor color="#5F7D97" /><rect x="5" y="6" width="54" height="36" fill="#48657F" /><path d="M5 6H59V42H5Z" {...LINES} /><path d="M32 6V42" {...LINES} strokeDasharray="4 3" /></>,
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
      <Floor color="#8A4B22" /><rect x="5" y="5" width="54" height="38" fill="#17804F" />
      {[7, 32, 57].flatMap(x => [7, 41].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={M.ink} />))}
      {[[20, 24, '#fff'], [36, 18, '#CF3430'], [44, 28, '#F2C84B'], [33, 31, '#2446A0']].map(([x, y, color]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.500" fill={color as string} stroke={M.ink} strokeWidth=".8" />)}
    </>
  ),
  domino: () => (
    <>
      <Floor color={M.plank} />
      <rect x="9" y="12" width="46" height="24" rx="4" fill="#FFFBEF" stroke={M.ink} strokeWidth="1.500" /><path d="M32 14V34" stroke={M.ink} strokeWidth="1.500" />
      <path d="M15 18h.01M26 18h.01M20.500 24h.01M15 30h.01M26 30h.01M38 18h.01M43.500 24h.01M49 30h.01" stroke={M.ink} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  cards: () => (
    <>
      <Floor color="#7D1F3B" />
      <g transform="translate(23 25) rotate(-12)"><rect x="-10" y="-15" width="20" height="30" rx="3" fill="#fff" stroke={M.ink} /><path d="M0-8C11 1 7 7 1.500 4L3.500 8.500H-3.500L-1.500 4C-7 7-11 1 0-8Z" fill={M.ink} /></g>
      <g transform="translate(41 24) rotate(12)"><rect x="-10" y="-15" width="20" height="30" rx="3" fill="#fff" stroke={M.ink} /><path d="M0 7C-12-.5-7-10 0-4C7-10 12-.5 0 7Z" fill={M.red} /></g>
    </>
  ),
  arm: () => (
    <>
      <Floor color="#30465C" /><rect y="36" width="64" height="12" fill={M.plank} />
      <path d="M6 38L30 14" stroke="#E9B48A" strokeWidth="9" strokeLinecap="round" /><path d="M58 38L34 14" stroke="#8D5A3B" strokeWidth="9" strokeLinecap="round" />
    </>
  ),
  desk: () => <><Floor color="#5B6470" /><rect x="12" y="12" width="40" height="24" rx="6" fill="#EFE3CB" /><path d="M20 7h8M36 7h8M20 41h8M36 41h8" stroke="#F2C84B" strokeWidth="5" strokeLinecap="round" /></>,
  chess: () => <><Floor color="#F2E3C6" />{Array.from({ length: 24 }, (_, index) => (index % 6 + Math.floor(index / 6)) % 2 === 1 && <rect key={index} x={(index % 6) * 10.67} y={Math.floor(index / 6) * 12} width="10.670" height="12" fill="#6D4C2E" />)}</>,
};
