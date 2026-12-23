import { useId } from 'react';
import { cn } from '@/lib/utils';
import '@/styles/boards/field.css';
import { MATERIALS as M } from './materials';
import { getScale, isPit, Ruler, Tape } from './MarksVenue';
import { Footprints, PitField, type PitPlace, PITS } from './PitField';
import { getField, ThrowField, type ThrowPlace, WIDTH } from './ThrowField';

interface MarksStripProps {
  place: PitPlace | ThrowPlace;
  /** O que está sendo digitado, em metros. Zero enquanto não há número. */
  typed: number;
  /** As outras marcas desta pessoa */
  others: number[];
  /** A melhor marca de todos na prova: no campo, os arcos ficam parados enquanto se digita */
  best: number;
  /** A maior medida possível */
  max: number;
}

/** Mais alta do que qualquer sobra de tela: o que passa é cortado em cima e embaixo */
const HEIGHT = 128;
const MIDDLE = HEIGHT / 2;
/** A areia tem tamanho conhecido: 9 m, ou 18 no triplo */
const LONGEST: Record<PitPlace, number> = { sand: 9, triple: 18 };
/** A marca digitada fica no meio, e as outras em volta: mesmo com a faixa bem baixa ela aparece */
const ROWS = [16, -16, 32, -32, 16];

const TooFar = ({ from }: { from: number }) => (
  <><path d={`M${from} ${MIDDLE}H${WIDTH}`} stroke="#fff" strokeWidth="6" /><path d={`M${from} ${MIDDLE}H${WIDTH}`} stroke={M.red} strokeWidth="3" /></>
);

function PitStrip({ id, place, typed, others, max }: MarksStripProps & { id: string; place: PitPlace }) {
  const { zero, far, pit } = PITS[place];
  const scale = Math.min(max, LONGEST[place]);
  const getX = (meters: number) => zero + (far - zero) * Math.min(meters / scale, 1);
  return (
    <>
      <PitField id={id} place={place} height={HEIGHT} />
      {others.map((meters, index) => <Footprints key={index} x={getX(meters)} y={MIDDLE + ROWS[index]} isOnTrack={getX(meters) < pit - 4} />)}
      {typed > max ? <TooFar from={zero} /> : typed > 0 && (
        <><Tape from={{ x: zero, y: MIDDLE }} to={{ x: getX(typed), y: MIDDLE }} /><Footprints x={getX(typed)} y={MIDDLE} isOnTrack={getX(typed) < pit - 4} /></>
      )}
    </>
  );
}

function ThrowStrip({ id, place, typed, others, max, scale }: MarksStripProps & { id: string; place: ThrowPlace; scale: number }) {
  const { x0, getX, getHalf } = getField(place, scale);
  return (
    <>
      <ThrowField id={id} place={place} scale={scale} y={MIDDLE} height={HEIGHT} />
      {others.map((meters, index) => {
        const x = getX(meters);
        const room = Math.max(0, getHalf(x) - 8);
        return <circle key={index} cx={x} cy={MIDDLE + Math.max(-room, Math.min(room, ROWS[index]))} r="5" fill="#fff" stroke={M.ink} strokeWidth="1.500" />;
      })}
      {typed > max ? <TooFar from={x0} /> : typed > 0 && (
        <><Tape from={{ x: x0, y: MIDDLE }} to={{ x: getX(typed), y: MIDDLE }} /><circle cx={getX(typed)} cy={MIDDLE} r="8" fill={M.focus} stroke={M.ink} strokeWidth="1.800" /></>
      )}
    </>
  );
}

/** Na tela do juiz: o lugar da prova na sobra entre as tentativas e o teclado. A marca anda a cada número digitado. */
export function MarksStrip(props: MarksStripProps) {
  const { place, typed, best, max } = props;
  const id = useId().replace(/:/g, '');
  const scale = Math.max(getScale(place, best ? [best] : []), typed <= max ? typed / 0.86 : 0);
  return (
    <div className={cn('field field-strip', `field-${place}`)} aria-hidden>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {isPit(place) ? <PitStrip {...props} id={id} place={place} /> : <ThrowStrip {...props} id={id} place={place} scale={scale} />}
      </svg>
      {!isPit(place) && <Ruler scale={scale} getLeft={meters => `${getField(place, scale).getX(meters) / WIDTH * 100}%`} />}
    </div>
  );
}
