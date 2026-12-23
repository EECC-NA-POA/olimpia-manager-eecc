import type { ReactNode } from 'react';
import type { AttemptVenue } from '@/lib/venues';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';

export type ThrowPlace = Exclude<AttemptVenue, 'sand' | 'triple'>;

interface ThrowGround {
  /** De onde sai a medida, e a metade da altura do campo ali e na borda direita */
  x0: number;
  a: number;
  b: number;
  /** Quantos metros aparecem enquanto não há marca */
  scale: number;
  isSand?: boolean;
  /** O corredor, o círculo ou a gaiola, em volta do meio do campo */
  start: ReactNode;
}

const Circle = ({ x, r }: { x: number; r: number }) => (
  <><circle cx={x} cy="2.500" r={r} fill={M.ink} opacity=".3" /><circle cx={x} r={r} fill={M.concrete} stroke={M.line} strokeWidth="3" /></>
);

const NET = [[74, -27], [54, -32], [26, -26], [12, -10], [12, 10], [26, 26], [54, 32], [74, 27]];
const Cage = ({ children }: { children: ReactNode }) => (
  <>
    <path d={`M${NET.join('L')}`} fill={M.ink} opacity=".16" />
    {children}
    <path d={`M${NET.join('L')}`} fill="none" stroke={M.line} strokeWidth="3" strokeDasharray="3 2" />
    {NET.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.800" fill={M.deep} stroke={M.line} strokeWidth="1.500" />)}
  </>
);

const runway: ThrowGround = {
  x0: 74, a: 11, b: 41, scale: 40,
  start: (
    <>
      <path d="M0-14H72V14H0Z" fill={M.track} /><path d="M0-14H72M0 14H72" stroke={M.line} strokeWidth="2.500" />
      <path d="M72-19V-14Q77 0 72 14V19" fill="none" stroke={M.line} strokeWidth="4" />
    </>
  ),
};
const STOP_BOARD = 'M51.800-14.200A26 26 0 0 1 51.800 14.200';

export const THROWS: Record<ThrowPlace, ThrowGround> = {
  sector: runway,
  ball: runway,
  shot: {
    x0: 52, a: 3.5, b: 47, scale: 12, isSand: true,
    start: <><Circle x={30} r={22} /><path d={STOP_BOARD} fill="none" stroke={M.ink} strokeWidth="8" /><path d={STOP_BOARD} fill="none" stroke={M.line} strokeWidth="5" /></>,
  },
  cage: { x0: 53, a: 2.1, b: 47, scale: 40, start: <Cage><Circle x={40} r={13} /></Cage> },
  hammer: {
    x0: 51, a: 1.8, b: 47, scale: 40,
    start: <><Cage><Circle x={40} r={11} /></Cage><path d="M74-27L88-13M74 27L88 13" stroke={M.line} strokeWidth="4" strokeLinecap="round" /></>,
  },
};

export const WIDTH = 328;
const FAR = 308;
export const getStep = (scale: number) => scale <= 5 ? 1 : scale <= 12 ? 2 : scale <= 30 ? 5 : scale <= 60 ? 10 : 20;
export const listArcs = (scale: number) => {
  const step = getStep(scale);
  return Array.from({ length: Math.floor(scale / step + 1e-9) }, (_, index) => (index + 1) * step);
};

/** As contas do campo: onde cai cada distância e quanto ele abre ali */
export function getField(place: ThrowPlace, scale: number, b = THROWS[place].b) {
  const { x0, a } = THROWS[place];
  const getX = (meters: number) => x0 + (FAR - x0) * Math.min(meters / scale, 1);
  const getHalf = (x: number) => a + (b - a) * (x - x0) / (WIDTH - x0);
  return {
    x0, a, b, getX, getHalf,
    /** O arco é curvo: o meio dele é a distância, e as pontas ficam um pouco para trás */
    getArc: (x: number) => { const half = getHalf(x); return `M${x - 0.2 * half} ${-half}Q${x + 0.2 * half} 0 ${x - 0.2 * half} ${half}`; },
    /** `side`: de -1, em cima, a 1, embaixo. Fica em cima do arco da distância e dentro das linhas. */
    getPoint: (meters: number, side: number) => {
      const x = getX(meters);
      const half = getHalf(x);
      const y = side * Math.max(0, half - 14);
      return { x: x - 0.2 * y * y / half, y };
    },
  };
}

interface ThrowFieldProps {
  id: string;
  place: ThrowPlace;
  scale: number;
  /** O meio do campo, a altura do desenho e a abertura na borda direita */
  y: number;
  height: number;
  b?: number;
}

/** O campo em leque, deitado: quem lança fica à esquerda */
export function ThrowField({ id, place, scale, y, height, b }: ThrowFieldProps) {
  const { isSand, start } = THROWS[place];
  const field = getField(place, scale, b);
  const color = isSand ? M.footprint : M.line;
  const top = `M${field.x0} ${-field.a}L${WIDTH} ${-field.b}`;
  const bottom = `M${field.x0} ${field.a}L${WIDTH} ${field.b}`;
  return (
    <>
      <Grass id={id} width={WIDTH} height={height} />
      <g transform={`translate(0 ${y})`}>
        <path d={`${top}V${field.b}L${field.x0} ${field.a}Z`} fill={isSand ? M.sand : '#fff'} opacity={isSand ? 1 : 0.18} />
        {listArcs(scale).map(meters => <path key={meters} d={field.getArc(field.getX(meters))} fill="none" stroke={color} strokeWidth="1.500" opacity={isSand ? 0.55 : 0.85} />)}
        <path d={top + bottom} stroke={isSand ? M.line : color} strokeWidth="3" />
        {start}
      </g>
    </>
  );
}
