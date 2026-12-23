import { getShotValue } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import { MATERIALS as M } from './materials';

/** Do anel 1 ao 10, de fora para dentro */
const RING_COLORS = [M.line, M.line, M.ringBlack, M.ringBlack, M.ringBlue, M.ringBlue, M.ringRed, M.ringRed, M.gold, M.gold];
/** Ângulo de girassol: uma flecha nunca cai em cima da outra */
const TURN = (137.5 * Math.PI) / 180;
const HAIR = { vectorEffect: 'non-scaling-stroke' as const, strokeWidth: 1 };

interface ArtProps {
  shots: string[];
  /** Resultado: nenhuma flecha está em jogo */
  isSettled?: boolean;
  /** Quanto vale cada pino da argola */
  values?: number[] | null;
}

/** O que já foi lançado, fincado no lugar de cada valor. O último, laranja, é o que está em jogo. */
function Marks({ shots, isSettled, x, y, radius, missY }: ArtProps & { x: number; y: number; radius: number; missY: number }) {
  // A prova inteira no mesmo alvo: marcas menores, para se ver onde elas se juntam
  const size = shots.length > 12 ? 2.9 : 4.6;
  return (
    <>
      {shots.map((shot, index) => {
        const value = getShotValue(shot);
        const isLast = !isSettled && index === shots.length - 1;
        const far = shot === 'X' ? radius / 40 : ((10.5 - value) * radius) / 10;
        const angle = TURN * (index + 1);
        const [cx, cy] = value === 0 ? [x - 30 + ((index * 13) % 60), missY] : [x + far * Math.cos(angle), y + far * Math.sin(angle)];
        const isMiss = value === 0;
        return (
          <g key={index} className={isLast ? 'range-shot' : undefined}>
            <circle cx={cx} cy={cy} r={size} fill={isLast ? M.focus : isMiss ? M.miss : M.ink} stroke={isLast ? M.ink : M.line} strokeWidth={size * 0.37} />
            <circle cx={cx} cy={cy} r={size / 4} fill={isLast ? M.ink : M.line} />
          </g>
        );
      })}
    </>
  );
}

function Archery({ shots, isSettled }: ArtProps) {
  const last = isSettled ? undefined : shots.at(-1);
  return (
    <>
      <ellipse cx="44" cy="93.500" rx="38" ry="3" fill="#000" opacity=".22" />
      <path d="M17 86 12 94M71 86l5 8" stroke={M.leg} strokeWidth="5" strokeLinecap="round" />
      <rect y="3" width="88" height="88" rx="7" fill="#A97C3F" />
      <rect width="88" height="88" rx="7" fill={M.wood} />
      <path d="M2 15.500H86M2 30H86M2 44H86M2 58H86M2 72.500H86" stroke={M.woodDark} strokeWidth="1.200" opacity=".7" />
      {RING_COLORS.map((color, index) => (
        <circle key={index} cx="44" cy="44" r={42 - index * 4.2} fill={color} stroke={index === 3 ? M.line : M.ink} strokeOpacity={index === 3 ? 0.9 : 0.55} {...HAIR} />
      ))}
      <circle cx="44" cy="44" r="2.100" fill="none" stroke={M.ink} strokeOpacity=".6" {...HAIR} />
      {last !== undefined && getShotValue(last) > 0 && (
        <circle key={shots.length} className="range-ring" cx="44" cy="44" r={(10.5 - getShotValue(last)) * 4.2} fill="none" stroke={M.focus} strokeWidth="4.200" />
      )}
      <Marks shots={shots} isSettled={isSettled} x={44} y={44} radius={42} missY={91} />
    </>
  );
}

function Shooting({ shots, isSettled }: ArtProps) {
  return (
    <>
      <ellipse cx="44" cy="93.500" rx="34" ry="2.800" fill="#000" opacity=".22" />
      <path d="M0 3.500H88" stroke={M.steel} strokeWidth="5" />
      <path d="M0 6.200H88" stroke="#5F6C73" strokeWidth="1.400" />
      <path d="M16 2v9M72 2v9" stroke="#2B343A" strokeWidth="5" strokeLinecap="round" />
      <rect x="3" y="10" width="82" height="83" rx="4" fill="#BFAE86" />
      <rect x="3" y="8" width="82" height="82" rx="4" fill={M.card} />
      {Array.from({ length: 10 }, (_, index) => {
        const isInBlack = index >= 6;
        return <circle key={index} cx="44" cy="49" r={38 - index * 3.8} fill={index === 6 ? M.ringBlack : 'none'} stroke={isInBlack && index > 6 ? M.line : M.ink} strokeOpacity={isInBlack ? 0.85 : 0.75} {...HAIR} />;
      })}
      <circle cx="44" cy="49" r="1.300" fill={M.line} />
      <Marks shots={shots} isSettled={isSettled} x={44} y={49} radius={38} missY={92} />
    </>
  );
}

/** Do fundo para a frente: 4, 3, 2 e 1. A da frente é a primeira a cair. */
const PINS = [[44, 38], [36, 31], [52, 31], [28, 24], [44, 24], [60, 24], [20, 17], [36, 17], [52, 17], [68, 17]].map(([x, y]) => [44 + (x - 44) * 0.72, y] as const);
const pinPath = 'M-2.200 7Q-4 2.500 -1.600 -1.500Q-2.600 -7 0 -7Q2.600 -7 1.600 -1.500Q4 2.500 2.200 7Z';

function Bowling({ shots }: ArtProps) {
  // Depois de derrubar tudo, a pista arma de novo
  let down = 0;
  shots.forEach(shot => { down = (down >= 10 ? 0 : down) + Number(shot); });
  return (
    <>
      <path d="M22 4H66L88 95H0Z" fill="#3A3F45" />
      <path d="M27 4H61L79 95H9Z" fill={M.wood} />
      <path d="M33.800 4 23 95M40.600 4 37 95M47.400 4 51 95M54.200 4 65 95" stroke={M.woodDark} strokeWidth="1" />
      <rect x="17" width="54" height="9" rx="2" fill="#1D2420" /><rect x="17" y="8" width="54" height="1.600" fill={M.red} />
      <path d="M44 55l2.600 5h-5.200zM35 58l2.600 5h-5.200zM53 58l2.600 5h-5.200z" fill={M.leg} opacity=".55" />
      {PINS.map(([x, y], index) => ({ x, y, isDown: index < down })).sort((a, b) => a.y - b.y).map(({ x, y, isDown }) => (
        <g key={`${x}-${y}`} transform={isDown ? `translate(${x} ${y + 5}) rotate(82) scale(.9)` : `translate(${x} ${y})`} opacity={isDown ? 0.4 : 1} className="range-pin">
          <path d={pinPath} fill={M.line} stroke="#6B5A3A" strokeWidth=".8" />
          <path d="M-1.900 -2.600H1.900M-1.800 -.9H1.800" stroke={M.red} strokeWidth="1" />
        </g>
      ))}
      <ellipse cx="44" cy="90" rx="10" ry="2.200" fill="#000" opacity=".25" />
      <circle cx="44" cy="81" r="9.500" fill={M.deep} stroke={M.ink} strokeWidth="1" />
      <path d="M38 76.500q2.500-3 6-3" fill="none" stroke={M.line} strokeOpacity=".7" strokeWidth="1.600" strokeLinecap="round" />
      <circle cx="42" cy="79" r="1.300" fill={M.line} /><circle cx="46.500" cy="78.500" r="1.300" fill={M.line} /><circle cx="44.800" cy="82.800" r="1.300" fill={M.line} />
    </>
  );
}

/** O mais difícil fica no fundo. Na ordem dos valores, do menor para o maior. */
const PEGS = [[20, 78], [68, 78], [44, 60], [25, 42], [63, 42]];

function Pegs({ shots, values, isSettled }: ArtProps) {
  const sorted = values ?? [1];
  // Todos valem 1: as argolas se espalham pelos pinos
  const pegs = shots.map((shot, index) => shot === '0' ? -1 : sorted.length === 1 ? index % PEGS.length : sorted.indexOf(Number(shot)));
  const counts = PEGS.map((_, peg) => pegs.filter(current => current === peg).length);
  const misses = pegs.filter(peg => peg === -1).length;
  const lastPeg = isSettled ? undefined : pegs.at(-1);
  return (
    <>
      <path d="M12 16H76L88 95H0Z" fill="#7A5228" />
      <path d="M12 12H76L88 91H0Z" fill={M.plank} />
      <path d="M8.400 36H79.600M4.600 61H83.400" stroke="#99602C" strokeWidth="1.200" />
      {PEGS.map(([x, y], index) => ({ x, y, count: Math.min(counts[index], 5), hasLast: index === lastPeg })).sort((a, b) => a.y - b.y).map(({ x, y, count, hasLast }) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y} rx="8" ry="3" fill="#000" opacity=".25" />
          <rect x={x - 3.8} y={y - 28} width="7.600" height="28.500" rx="3.800" fill={M.card} stroke="#6B4A1E" strokeWidth="1" />
          <path d={`M${x - 1.3} ${y - 23}V${y - 6}`} stroke={M.line} strokeWidth="1.500" strokeLinecap="round" />
          {Array.from({ length: count }, (_, ring) => (
            <g key={ring} className="range-shot">
              <ellipse cx={x} cy={y - 2 - ring * 4.5} rx="11" ry="4.600" fill="none" stroke={M.ink} strokeWidth="5.200" />
              <ellipse cx={x} cy={y - 2 - ring * 4.5} rx="11" ry="4.600" fill="none" stroke={hasLast && ring === count - 1 ? M.focus : M.ringRed} strokeWidth="3.400" />
              <path d={`M${x - 3.8} ${y - 8 - ring * 4.5}h7.600v4.500h-7.600z`} fill={M.card} />
            </g>
          ))}
        </g>
      ))}
      {Array.from({ length: Math.min(misses, 6) }, (_, index) => (
        <ellipse key={index} cx={9 + index * 14} cy="5" rx="6" ry="2.700" fill="none" stroke="#C5CCD2" strokeWidth="2.600" />
      ))}
    </>
  );
}

/** Sem saber o lugar: um placar, que serve para tudo */
const Scoreboard = () => (
  <>
    <ellipse cx="44" cy="93.500" rx="34" ry="2.800" fill="#000" opacity=".22" />
    <path d="M22 70 16 93M66 70l6 23" stroke={M.leg} strokeWidth="5" strokeLinecap="round" />
    <rect x="4" y="13" width="80" height="60" rx="7" fill="#082516" />
    <rect x="4" y="9" width="80" height="60" rx="7" fill={M.deep} stroke={M.card} strokeWidth="3" />
    {[24, 39, 54].map((y, row) => <path key={y} d={`M16 ${y}h${[22, 30, 18][row]}M60 ${y}h12`} stroke={M.card} strokeOpacity=".85" strokeWidth="5" strokeLinecap="round" />)}
  </>
);

const ART = { target: Archery, range: Shooting, bowling: Bowling, pegs: Pegs };
/** Só as formas, em uma caixa de 88 x 96, para caber em outro desenho */
export const FaceArt = ({ venue, ...art }: ArtProps & { venue: RoundVenue | null }) => {
  const Art = venue ? ART[venue] : Scoreboard;
  return <Art {...art} />;
};

interface TargetFaceProps {
  venue: RoundVenue | null;
  /** O que já foi lançado nesta série */
  shots?: string[];
  values?: number[] | null;
  isSettled?: boolean;
  className?: string;
}

/** Um alvo, uma pista ou uma tábua de argolas. Só mostra: quem lança são as teclas. */
export function TargetFace({ venue, shots = [], values, isSettled, className }: TargetFaceProps) {
  return (
    <span className={cn('range-face', className)} aria-hidden>
      <svg viewBox="0 0 88 96" className="block h-full w-full overflow-visible"><FaceArt venue={venue} shots={shots} values={values} isSettled={isSettled} /></svg>
      {/* O número de cada pino não fica dentro do desenho, para não encolher com ele */}
      {venue === 'pegs' && values && values.length > 1 && values.map((value, index) => (
        <span key={value} className="range-peg" style={{ left: `${(PEGS[index][0] / 88) * 100}%`, top: `${((PEGS[index][1] + 3) / 96) * 100}%` }}>{value}</span>
      ))}
    </span>
  );
}
