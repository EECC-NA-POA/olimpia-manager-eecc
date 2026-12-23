import { Grass } from './Grass';
import { MATERIALS as M } from './materials';
import { WIDTH } from './ThrowField';

export type PitPlace = 'sand' | 'triple';

/** Onde a medida começa, até onde ela vai e onde começa a areia, em x */
export const PITS: Record<PitPlace, { zero: number; far: number; pit: number }> = {
  sand: { zero: 89, far: 306, pit: 108 },
  triple: { zero: 54, far: 312, pit: 184 },
};

interface PitFieldProps {
  id: string;
  place: PitPlace;
  height: number;
  /** Onde começa a areia. No triplo ela recua quando a marca cairia na pista. */
  pit?: number;
}

/** O corredor, a tábua e a areia, vistos de cima */
export function PitField({ id, place, height, pit = PITS[place].pit }: PitFieldProps) {
  const { zero } = PITS[place];
  const width = WIDTH - 9 - pit;
  const y = height / 2;
  return (
    <>
      <Grass id={id} width={WIDTH} height={height} />
      <rect y={y - 18} width={pit + 3} height="36" fill={M.track} />
      <path d={`M0 ${y - 18}H${pit}M0 ${y + 18}H${pit}`} stroke={M.line} strokeWidth="3" />
      {place === 'triple' && [0.45, 0.785].map((part, index) => <ellipse key={part} cx={zero + (pit - zero) * part} cy={y + (index ? 6 : -6)} rx="7" ry="3.500" fill={M.line} />)}
      <rect x={pit} y="12" width={width} height={height - 21} rx="6" fill="#B99B5E" />
      <rect x={pit} y="9" width={width} height={height - 21} rx="6" fill={M.sand} stroke="#F8F1DD" strokeWidth="3" />
      <g fill="none" stroke={M.sandDark} strokeWidth="1.300" opacity=".75">
        {Array.from({ length: Math.floor((height - 32) / 13) }, (_, index) => (
          <path key={index} d={`M${pit + 8} ${22 + index * 13}q${width / 8} ${index % 2 ? 4 : -4} ${width / 4} 0t${width / 4} 0t${width / 4} 0t${width / 4 - 16} 0`} />
        ))}
      </g>
      <rect x={zero - 9} y={y - 17} width="9" height="38" fill={M.ink} opacity=".35" />
      <rect x={zero - 9} y={y - 20} width="9" height="38" rx="1" fill={M.line} />
      <path d={`M${zero - 0.8} ${y - 20}v38`} stroke={M.ink} strokeWidth="1.600" />
    </>
  );
}

/** Os dois pés na areia. Fora dela, a pegada marrom sumiria na pista vermelha. */
export const Footprints = ({ x, y, isOnTrack }: { x: number; y: number; isOnTrack?: boolean }) => (
  <g fill={isOnTrack ? M.line : M.footprint}>
    {[-4.5, 4.5].map(side => <g key={side}><ellipse cx={x + 9} cy={y + side} rx="4.600" ry="3.300" /><circle cx={x + 2.6} cy={y + side} r="2.300" /></g>)}
  </g>
);
