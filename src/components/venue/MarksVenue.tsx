import { type ReactNode, useId } from 'react';
import type { Venue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';

export type MarkPlace = Extract<Venue, 'sand' | 'triple' | 'bar' | 'sector' | 'shot' | 'cage'>;

export interface Mark {
  /** "4,32 m". Vazio marca só o lugar. */
  label: string;
  /** Nulo quando não valeu: não aparece no lugar da prova */
  meters: number | null;
  /** A que está em questão agora, com a trena. No máximo uma. */
  isFocus?: boolean;
}

interface MarksVenueProps {
  place: MarkPlace;
  marks: Mark[];
  /** Quantos metros cabem no desenho */
  scale: number;
  /** O desenho em palavras, para quem não o vê */
  label: string;
  className?: string;
}

const WIDTH = 328;
const FOOTPRINTS_ROOM = 8;

interface Point { x: number; y: number }
interface RealMark extends Mark { meters: number; index: number }

interface Ground {
  height: number;
  /** Onde a medida começa e até onde ela vai, em x */
  zero: number;
  far: number;
  draw: (id: string, scale: number, shortest: number) => ReactNode;
}

const Pit = ({ x }: { x: number }) => {
  const width = WIDTH - 8 - x;
  return (
    <>
      <rect x={x} y="12" width={width} height="84" rx="5" fill={M.sand} stroke="#F8F1DD" strokeWidth="3" />
      <g fill="none" stroke={M.sandDark} strokeWidth="1.200" opacity=".7">
        {[22, 36, 50, 64, 78, 90].map((y, index) => (
          <path key={y} d={`M${x + 8} ${y}q${width / 8} ${index % 2 ? 4 : -4} ${width / 4} 0t${width / 4} 0t${width / 4} 0t${width / 4 - 16} 0`} />
        ))}
      </g>
    </>
  );
};

const TRIPLE = { zero: 40, far: 312, pit: 180 };
/** A areia do triplo começa sempre no mesmo lugar. Só recua quando uma marca já gravada cairia na pista. */
const getTriplePit = (scale: number, shortest: number) =>
  Math.min(TRIPLE.pit, TRIPLE.zero + (TRIPLE.far - TRIPLE.zero) * shortest / scale - FOOTPRINTS_ROOM);

const getStep = (scale: number) => scale <= 12 ? 2 : scale <= 30 ? 5 : scale <= 60 ? 10 : 20;

function Arcs({ zero, scale, getHalf }: { zero: number; scale: number; getHalf: (x: number) => number }) {
  const step = getStep(scale);
  return (
    <>
      {Array.from({ length: Math.floor((scale - 0.01) / step) }, (_, index) => (index + 1) * step).map(meters => {
        const x = zero + (314 - zero) * meters / scale;
        const half = getHalf(x);
        return <path key={meters} d={`M${x - half * 0.12} ${60 - half}Q${x + half * 0.12} 60 ${x - half * 0.12} ${60 + half}`} fill="none" stroke="#fff" strokeWidth="1.500" opacity=".75" />;
      })}
    </>
  );
}

const CIRCLE = { x: 20, r: 15 };
const getCircleHalf = (x: number) => 54 * (x - CIRCLE.x) / 302;
const getRunwayHalf = (x: number) => 12 + 42 * (x - 34) / 288;

const circleGround = (extra: ReactNode): Ground => ({
  height: 120, zero: 36, far: 314,
  draw: (id, scale) => (
    <>
      <Grass id={id} width={WIDTH} height={120} />
      <path d="M20 60L322 6V114Z" fill="#fff" opacity=".16" />
      <Arcs zero={36} scale={scale} getHalf={getCircleHalf} />
      <path d="M20 60L324 5.600M20 60L324 114.400" stroke={M.line} strokeWidth="3" />
      <circle cx={CIRCLE.x} cy="60" r={CIRCLE.r} fill={M.concrete} stroke={M.line} strokeWidth="3" />
      {extra}
    </>
  ),
});
const stopBoard = 'M33.300 48.500A15 15 0 0 1 33.300 71.500';

const GROUNDS: Record<Exclude<MarkPlace, 'bar'>, Ground> = {
  sand: {
    height: 108, zero: 89, far: 306,
    draw: id => (
      <>
        <Grass id={id} width={WIDTH} height={108} />
        <rect y="36" width="112" height="36" fill={M.track} />
        <path d="M0 36H108M0 72H108" stroke={M.line} strokeWidth="3" />
        <rect x="80" y="34.500" width="9" height="39" fill={M.line} />
        <Pit x={108} />
      </>
    ),
  },
  triple: {
    height: 108, zero: TRIPLE.zero, far: TRIPLE.far,
    draw: (id, scale, shortest) => {
      const pit = getTriplePit(scale, shortest);
      return (
        <>
          <Grass id={id} width={WIDTH} height={108} />
          <rect y="36" width={pit} height="36" fill={M.track} />
          <path d={`M0 36H${pit}M0 72H${pit}`} stroke={M.line} strokeWidth="3" />
          <rect x="32" y="34.500" width="8" height="39" fill={M.line} />
          <Pit x={pit} />
          {[0.45, 0.785].map((part, index) => <ellipse key={part} cx={40 + (pit - 40) * part} cy={index ? 60 : 48} rx="7" ry="3.500" fill={M.line} />)}
        </>
      );
    },
  },
  sector: {
    height: 120, zero: 34, far: 314,
    draw: (id, scale) => (
      <>
        <Grass id={id} width={WIDTH} height={120} />
        <path d="M34 48L322 6V114L34 72Z" fill="#fff" opacity=".16" />
        <Arcs zero={34} scale={scale} getHalf={getRunwayHalf} />
        <path d="M34 48L324 5.700M34 72L324 114.300" stroke={M.line} strokeWidth="3" />
        <rect y="48" width="32" height="24" fill={M.track} />
        <path d="M0 48H32M0 72H32" stroke={M.line} strokeWidth="2.500" />
        <path d="M30 44Q38 60 30 76" fill="none" stroke={M.line} strokeWidth="4.500" />
      </>
    ),
  },
  shot: circleGround(<><path d={stopBoard} fill="none" stroke={M.ink} strokeWidth="8" /><path d={stopBoard} fill="none" stroke="#fff" strokeWidth="5" /></>),
  cage: circleGround(<path d="M40 34L14 30L3 46V74L14 90L40 86" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="3 2" />),
};

/** Reparte as marcas de cima a baixo, sem duas seguidas coladas */
const ROWS: Record<number, number[]> = { 1: [0], 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 1, 3], 5: [1, 3, 0, 4, 2], 6: [1, 4, 2, 0, 5, 3] };
const SIDES = [-0.12, 0.55, -0.6, 0.24, -0.34, 0.78];

const LABEL = 'absolute -translate-y-1/2 whitespace-nowrap font-display text-sm font-bold leading-none';
const focusStyle = { background: M.focus, color: M.ink };
const isReal = (mark: Mark & { index: number }): mark is RealMark => mark.meters !== null;

/**
 * As marcas no lugar da prova: a areia, o setor ou a barra.
 * Só a distância é de verdade. Para que lado foi, ninguém anota: quem escolhe é a ordem das tentativas.
 */
export function MarksVenue({ place, marks, scale, label, className }: MarksVenueProps) {
  const id = useId().replace(/:/g, '');
  const real = marks.map((mark, index) => ({ ...mark, index })).filter(isReal);
  if (place === 'bar') return <BarVenue marks={real} scale={scale} label={label} id={id} className={className} />;

  const ground = GROUNDS[place];
  const isPit = place === 'sand' || place === 'triple';
  const shortest = Math.min(scale, ...real.filter(({ isFocus }) => !isFocus).map(({ meters }) => meters));
  const pitX = place === 'triple' ? getTriplePit(scale, shortest) : 108;
  const count = Math.min(real.length, 6);
  const getPoint = ({ meters, index }: RealMark): Point => {
    const x = ground.zero + (ground.far - ground.zero) * Math.min(meters / scale, 1);
    if (isPit) return { x, y: 14 + 80 * (ROWS[count][real.findIndex(mark => mark.index === index) % 6] + 0.5) / count };
    return { x, y: 60 + SIDES[index % 6] * (place === 'sector' ? getRunwayHalf(x) : getCircleHalf(x)) };
  };
  /** De onde sai a trena: da tábua, da linha ou da beira do círculo, na direção da marca */
  const getStart = ({ x, y }: Point): Point => {
    if (isPit) return { x: ground.zero, y };
    if (place === 'sector') return { x: 34, y: 60 };
    const size = Math.hypot(x - CIRCLE.x, y - 60);
    return { x: CIRCLE.x + 16 * (x - CIRCLE.x) / size, y: 60 + 16 * (y - 60) / size };
  };

  const focus = real.find(({ isFocus }) => isFocus);
  const end = focus && getPoint(focus);
  const start = end && getStart(end);
  const tape = start && end && `M${start.x} ${start.y}L${end.x} ${end.y}`;

  const getLabelProps = (mark: RealMark) => {
    const point = getPoint(mark);
    const chip = 'rounded px-1.5 py-1';
    if (mark.isFocus && start) {
      const length = point.x - start.x;
      // Trena curta: em cima dela a etiqueta taparia a marca, então vai depois
      if (length < 90) return { x: point.x + (isPit ? 18 : 12), y: point.y, className: chip, style: focusStyle };
      return { x: start.x + length * 0.38, y: start.y + (point.y - start.y) * 0.38, className: cn(chip, '-translate-x-1/2'), style: focusStyle };
    }
    const isFar = point.x > 200;
    return {
      x: isFar ? point.x - 6 : point.x + (isPit ? 16 : 9),
      y: point.y,
      className: cn(!isPit && chip, isFar && '-translate-x-full'),
      style: isPit ? { color: M.ink } : { background: M.deep, color: '#fff' },
    };
  };

  return (
    <div className={cn('relative overflow-hidden rounded-lg', className)} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${WIDTH} ${ground.height}`} className="block w-full" aria-hidden>
        {ground.draw(id, scale, shortest)}
        {tape && <><path d={tape} stroke={M.ink} strokeWidth="5" opacity=".9" /><path d={tape} stroke={M.focus} strokeWidth="3" /></>}
        {real.map(mark => {
          const { x, y } = getPoint(mark);
          if (isPit) {
            // Fora da areia, a pegada marrom some na pista vermelha
            return <g key={mark.index} fill={x + 6 < pitX ? M.line : M.footprint}><ellipse cx={x + 6} cy={y - 4} rx="6.500" ry="3" /><ellipse cx={x + 6} cy={y + 4} rx="6.500" ry="3" /></g>;
          }
          return <circle key={mark.index} cx={x} cy={y} r={mark.isFocus ? 6.5 : 5} fill={mark.isFocus ? M.focus : M.line} stroke={M.ink} strokeWidth="2" />;
        })}
      </svg>
      {real.filter(mark => mark.label).map(mark => {
        const { x, y, className: labelClass, style } = getLabelProps(mark);
        return <span key={mark.index} className={cn(LABEL, labelClass)} style={{ left: `${x / WIDTH * 100}%`, top: `${y / ground.height * 100}%`, ...style }}>{mark.label}</span>;
      })}
    </div>
  );
}

/** A barra entre os postes, com o colchão embaixo */
function BarVenue({ marks, scale, label, id, className }: { marks: RealMark[]; scale: number; label: string; id: string; className?: string }) {
  const getY = (meters: number) => 112 - 98 * Math.min(meters / scale, 1);
  const focus = marks.find(({ isFocus }) => isFocus);
  // Etiqueta só onde cabe: a do destaque sempre, as outras quando sobram 16 px
  const taken = focus ? [getY(focus.meters)] : [];
  const labelled = marks.filter(mark => {
    if (mark === focus) return true;
    const y = getY(mark.meters);
    if (!mark.label || taken.some(other => Math.abs(other - y) < 16)) return false;
    taken.push(y);
    return true;
  });
  return (
    <div className={cn('relative overflow-hidden rounded-lg', className)} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${WIDTH} 128`} className="block w-full" aria-hidden>
        <defs>
          <pattern id={`${id}b`} width="24" height="8" patternUnits="userSpaceOnUse"><rect width="24" height="8" fill={M.focus} /><rect x="14" width="10" height="8" fill="#fff" /></pattern>
        </defs>
        <rect width={WIDTH} height="112" fill={M.deck} />
        <Grass id={id} width={WIDTH} height={16} y={112} />
        <rect x="62" y="86" width="168" height="26" rx="4" fill={M.mat} /><path d="M62 99H230" stroke="#fff" strokeWidth="1.500" opacity=".5" />
        <path d="M68 8V112M224 8V112" stroke={M.deep} strokeWidth="6" /><path d="M58 112H78M214 112H234" stroke={M.deep} strokeWidth="4" />
        {marks.filter(mark => mark !== focus).map(mark => <path key={mark.index} d={`M71 ${getY(mark.meters)}H221`} stroke={M.deep} strokeWidth="2.500" strokeDasharray="7 5" opacity=".75" />)}
        {focus && <><rect x="66" y={getY(focus.meters) - 4} width="160" height="8" fill={M.ink} /><rect x="67" y={getY(focus.meters) - 3} width="158" height="6" fill={`url(#${id}b)`} /></>}
      </svg>
      {labelled.map(mark => (
        <span
          key={mark.index}
          className={cn(LABEL, mark === focus ? 'rounded px-1.5 py-1' : 'pl-1.5')}
          style={{ left: '73%', top: `${getY(mark.meters) / 128 * 100}%`, ...(mark === focus ? focusStyle : { color: M.deep }) }}
        >
          {mark.label}
        </span>
      ))}
    </div>
  );
}

/** Onde cada tentativa de exemplo cai, em décimos do desenho */
const EXAMPLES = [6, 7.8, 6.8, 8.6, 5.4, 7.2];

/** O lugar com uma marca de exemplo para cada tentativa, e a melhor em destaque */
export function AttemptsPreview({ place, attempts, className }: { place: MarkPlace | null; attempts: number; className?: string }) {
  const examples = EXAMPLES.slice(0, attempts);
  const best = Math.max(...examples);
  return (
    <MarksVenue
      place={place ?? 'sector'}
      scale={10}
      className={className}
      label={attempts === 1 ? 'Uma tentativa' : `${attempts} tentativas, e vale a melhor`}
      marks={examples.map(meters => ({ meters, label: meters === best ? 'vale esta' : '', isFocus: meters === best }))}
    />
  );
}
