import { useId } from 'react';
import { cn } from '@/lib/utils';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';

const HEIGHT = 112;
const ART_WIDTH = 112;
const ARROWS = [[4, -6], [-12, 3], [9, 14], [-7, -19], [22, -4], [-20, 16], [2, 27], [-27, -8], [17, -24], [30, 12], [-14, 31], [-33, 20]];
/** Do 1 ao 10, de fora para dentro */
const RINGS = ['#FFFFFF', '#FFFFFF', '#22262B', '#22262B', '#2E7FC2', '#2E7FC2', '#D7352B', '#D7352B', '#F4C430', '#F4C430'];
const PINS = [[36, 14], [49.5, 14], [62.5, 14], [76, 14], [42.5, 27], [56, 27], [69.5, 27], [49.5, 40], [62.5, 40], [56, 53]];
const getPin = (x: number, y: number) =>
  `M${x - 3.2} ${y + 6}Q${x - 6} ${y - 1} ${x - 2.2} ${y - 6}Q${x - 3} ${y - 11} ${x} ${y - 11}Q${x + 3} ${y - 11} ${x + 2.2} ${y - 6}Q${x + 6} ${y - 1} ${x + 3.2} ${y + 6}Z`;

const TargetArt = ({ id, shots }: { id: string; shots: number }) => (
  <>
    <Grass id={id} width={ART_WIDTH} height={HEIGHT} />
    <circle cx="56" cy="56" r="51.500" fill="#fff" />
    {RINGS.map((color, index) => {
      const isDark = color === '#22262B';
      return <circle key={index} cx="56" cy="56" r={50 - index * 5} fill={color} stroke={isDark ? '#fff' : '#22262B'} strokeOpacity={isDark ? 0.5 : 0.35} strokeWidth=".8" />;
    })}
    {ARROWS.slice(0, shots).map(([x, y]) => <circle key={`${x},${y}`} cx={56 + x} cy={56 + y} r="4.200" fill={M.ink} stroke="#fff" strokeWidth="1.800" />)}
  </>
);

const BowlingArt = () => (
  <>
    <rect width={ART_WIDTH} height={HEIGHT} fill="#3B2A1A" />
    <path d="M26 0H86L94 112H18Z" fill={M.wood} />
    <path d="M36 0L31 112M46 0L43.500 112M56 0V112M66 0L68.500 112M76 0L81 112" stroke={M.woodDark} strokeWidth="1" />
    {PINS.map(([x, y]) => <g key={`${x},${y}`}><path d={getPin(x, y)} fill="#fff" stroke="#8A6A3C" strokeWidth=".8" /><path d={`M${x - 2.3} ${y - 5.5}H${x + 2.3}`} stroke={M.red} strokeWidth="1.600" /></g>)}
    <circle cx="56" cy="92" r="11" fill={M.deep} /><g fill="#fff"><circle cx="53" cy="88" r="1.500" /><circle cx="58" cy="87" r="1.500" /><circle cx="56.500" cy="92" r="1.500" /></g>
  </>
);

interface SeriesSheetProps {
  /** Nulo quando não se sabe o lugar: fica só a folha */
  venue: 'target' | 'bowling' | null;
  rounds: number;
  shots: number;
  className?: string;
}

/** Uma linha por série e uma bolinha por jogada: é a folha que o juiz vai preencher */
export function SeriesSheet({ venue, rounds, shots, className }: SeriesSheetProps) {
  const id = useId().replace(/:/g, '');
  const x = venue ? ART_WIDTH + 12 : 12;
  const gap = Math.min(20, 100 / rounds);
  const step = Math.min(18, (328 - x - 14) / shots);
  const radius = Math.min(5, gap / 2 - 1.2, step / 2 - 1.5);
  const top = (HEIGHT - gap * rounds) / 2 + gap / 2;
  return (
    <div className={cn('overflow-hidden rounded-lg border', className)} role="img" aria-label={`${rounds} séries, com ${shots} jogadas em cada uma`}>
      <svg viewBox={`0 0 328 ${HEIGHT}`} className="block w-full bg-white" aria-hidden>
        {venue && (
          <>
            <clipPath id={`${id}c`}><rect width={ART_WIDTH} height={HEIGHT} /></clipPath>
            <g clipPath={`url(#${id}c)`}>{venue === 'target' ? <TargetArt id={id} shots={shots} /> : <BowlingArt />}</g>
          </>
        )}
        {Array.from({ length: rounds }, (_, row) => (
          <g key={row}>
            {row > 0 && gap > 12 && <path d={`M${x} ${top + gap * (row - 0.5)}H318`} stroke="#D9DEE5" strokeWidth="1" />}
            {Array.from({ length: shots }, (_, shot) => <circle key={shot} cx={x + step / 2 + shot * step} cy={top + row * gap} r={radius} fill={M.deep} />)}
          </g>
        ))}
      </svg>
    </div>
  );
}
