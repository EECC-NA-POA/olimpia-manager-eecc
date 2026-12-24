import { useId } from 'react';
import { formatBar } from '@/lib/heights';
import type { HeightVenue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import '@/styles/boards/field.css';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';
import { Figure, paint } from './Piece';
import { t } from '@/i18n/t';

const WIDTH = 328;
const HEIGHT = 136;
const GROUND = 122;
/** A altura, em centímetros, em que a barra chega ao alto do desenho */
const TOPS: Record<HeightVenue, number> = { bar: 200, pole: 400 };
const ROOM = 88;
const POSTS = [68, 224];

interface BarVenueProps {
  place: HeightVenue | null;
  /** Em centímetros. Zero deixa a barra sem placa, embaixo. */
  bar: number;
  /** O desenho em palavras, para quem não o vê */
  label?: string;
  isWoman?: boolean;
  color?: number;
  className?: string;
  /** Tocar na placa, para acertar a altura */
  onPickBar?: () => void;
}

/** A barra entre os postes, com o colchão atrás. Quando ela sobe, a pessoa e a placa sobem junto. */
export function BarVenue({ place, bar, label = t`Barra em ${formatBar(bar)}`, isWoman, color = 0, className, onPickBar }: BarVenueProps) {
  const id = useId().replace(/:/g, '');
  const isPole = place === 'pole';
  const y = GROUND - ROOM * bar / Math.max(TOPS[place ?? 'bar'], bar);
  const mat = isPole ? 18 : 26;
  const plate = { className: 'field-plate field-moving', style: { top: `${y / HEIGHT * 100}%` } };
  return (
    <div className={cn('field field-bar', className)} {...(!onPickBar && { role: 'img', 'aria-label': label })} style={paint(color)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
        <defs>
          <pattern id={`${id}b`} width="26" height="8" patternUnits="userSpaceOnUse"><rect width="26" height="8" fill={M.focus} /><rect x="13" width="13" height="8" fill="#fff" /></pattern>
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill={M.deck} />
        <path d="M0 92q20-16 44-4 14-18 42-6 26-16 50 0 22-14 48-2 24-14 46 0 26-14 48 2 22-12 50-2V112H0Z" fill="#A9CDB4" />
        <Grass id={id} width={WIDTH} height={HEIGHT} y={104} />
        <path d={`M0 ${GROUND - 4}H${WIDTH}V${HEIGHT}H0Z`} fill={M.track} /><path d={`M0 ${GROUND - 4}H${WIDTH}`} stroke={M.line} strokeWidth="2.500" />
        <rect x="58" y={GROUND - mat + 3} width="176" height={mat} rx="5" fill="#073B60" />
        <rect x="58" y={GROUND - mat} width="176" height={mat} rx="5" fill={M.mat} />
        <path d={`M58 ${GROUND - mat + 9}H234`} stroke="#fff" strokeWidth="2" opacity=".55" /><path d={`M146 ${GROUND - mat + 9}V${GROUND}`} stroke="#073B60" strokeWidth="1.500" opacity=".6" />
        {POSTS.map(x => (
          <g key={x}>
            <path d={`M${x - 12} ${GROUND + 1}H${x + 12}`} stroke={M.ink} strokeWidth="6" strokeLinecap="round" />
            <path d={`M${x} 10V${GROUND}`} stroke={M.deep} strokeWidth="7" strokeLinecap="round" />
            {Array.from({ length: 10 }, (_, index) => <path key={index} d={`M${x - 3.5} ${GROUND - ROOM * (index + 1) / 10}h${index % 5 === 4 ? 7 : 3.5}`} stroke="#fff" strokeWidth="1.300" opacity=".8" />)}
          </g>
        ))}
        {isPole && <path d={`M182 ${GROUND}Q${212} ${(GROUND + y) / 2} 166 ${y - 12}`} fill="none" stroke={M.ink} strokeWidth="5" strokeLinecap="round" />}
        {isPole && <path d={`M182 ${GROUND}Q${212} ${(GROUND + y) / 2} 166 ${y - 12}`} fill="none" stroke="#F7B500" strokeWidth="2.600" strokeLinecap="round" />}
        <g className="field-moving" style={{ transform: `translateY(${y}px)` }}>
          <rect x="66" y="-4.500" width="160" height="10" rx="2" fill={M.ink} /><rect x="67.500" y="-3" width="157" height="6" fill={`url(#${id}b)`} />
          {POSTS.map(x => <rect key={x} x={x - 6} y="1.500" width="12" height="5" rx="1.500" fill={M.ink} />)}
        </g>
      </svg>
      <span className="field-athlete field-moving" style={plate.style}><Figure pose="flop" isWoman={isWoman} /></span>
      {onPickBar
        ? <button type="button" {...plate} aria-label={t`${label}. Mudar a altura`} onClick={onPickBar}>{formatBar(bar)}</button>
        : bar > 0 && <span {...plate}>{formatBar(bar)}</span>}
    </div>
  );
}

/** Sem uma pessoa de verdade: na prova mista, mulher e homem se revezam conforme a altura */
export const BarPreview = ({ bar, isWoman = Math.floor(bar / 10) % 2 === 0, place }: Pick<BarVenueProps, 'place' | 'bar' | 'isWoman'>) => <BarVenue place={place} bar={bar} isWoman={isWoman} />;
