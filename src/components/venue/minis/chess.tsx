import type { ChessVenue } from '@/lib/venues';
import { TOKENS } from '../ChessPiece';
import { MATERIALS as M } from '../materials';
import { Floor, type Mini } from './mini';

const DARK_SQUARES = Array.from({ length: 24 }, (_, index) => ({ row: Math.floor(index / 6), column: index % 6 }))
  .filter(({ row, column }) => (row + column) % 2 === 1)
  .map(({ row, column }) => `M${10 + column * 7.33} ${7 + row * 7.5}h7.330v7.500h-7.330z`)
  .join('');

/** Uma mesa do salão com as peças dos dois lados */
const createMini = (venue: ChessVenue): Mini => () => (
  <>
    <Floor color="#35566A" />
    <rect x="6" y="7" width="52" height="38" rx="4" fill="#A9793F" />
    <rect x="6" y="3" width="52" height="38" rx="4" fill={M.wood} />
    <rect x="10" y="7" width="44" height="30" fill="#F2E3C6" />
    <path d={DARK_SQUARES} fill="#6D4C2E" />
    <g strokeLinejoin="round">
      <path d={TOKENS[venue]} transform="translate(6.500 5.500) scale(.86)" fill="#1D1A17" stroke="#FFFDF6" strokeWidth="4.500" paintOrder="stroke" />
      <path d={TOKENS[venue]} transform="translate(23 5.500) scale(.86)" fill="#FFFDF6" stroke="#1B1206" strokeWidth="2.600" />
    </g>
  </>
);

export const chessMinis: Record<ChessVenue, Mini> = { chess: createMini('chess'), checkers: createMini('checkers') };
