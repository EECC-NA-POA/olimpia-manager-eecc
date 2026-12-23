import type { GameVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { Floor, LINES, type Mini } from './mini';

const net = <path d="M32 3V45" stroke={M.ink} strokeWidth="2.500" />;

/** Quadras, mesas e tabuleiros */
export const gamesMinis: Record<GameVenue, Mini> = {
  volley: () => <><Floor color="#E9A35B" /><rect x="5" y="6" width="54" height="36" fill="#F2BC80" stroke="#fff" strokeWidth="2" /><path d="M23 6V42M41 6V42" stroke="#fff" strokeWidth="1.600" />{net}</>,
  beach: () => <><Floor color={M.sand} /><rect x="5" y="6" width="54" height="36" fill="none" stroke={M.mat} strokeWidth="2.200" />{net}</>,
  futsal: () => <><Floor color={M.wood} /><rect x="4" y="5" width="56" height="38" {...LINES} /><path d="M32 5V43M4 14A11 11 0 0 1 4 34M60 14A11 11 0 0 0 60 34" {...LINES} /><circle cx="32" cy="24" r="6" {...LINES} /></>,
  pitch: grass => <>{grass}<path d="M4 5H60V43H4ZM32 5V43M4 13H14V35H4M60 13H50V35H60" {...LINES} /><circle cx="32" cy="24" r="7" {...LINES} /></>,
  table: () => <><Floor color={M.deck} /><rect x="5" y="9" width="54" height="30" fill="#0E5A95" stroke="#fff" strokeWidth="2" /><path d="M5 24H59" stroke="#fff" strokeWidth="1" />{net}</>,
  chess: () => <><Floor color="#F2E3C6" />{Array.from({ length: 24 }, (_, index) => (index % 6 + Math.floor(index / 6)) % 2 === 1 && <rect key={index} x={(index % 6) * 10.67} y={Math.floor(index / 6) * 12} width="10.670" height="12" fill="#6D4C2E" />)}</>,
};
