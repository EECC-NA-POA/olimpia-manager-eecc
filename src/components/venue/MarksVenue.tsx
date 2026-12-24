import { useId } from 'react';
import type { Venue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import '@/styles/boards/field.css';
import { BarVenue } from './BarVenue';
import { MATERIALS as M } from './materials';
import { Figure, paint } from './Piece';
import { Footprints, PitField, type PitPlace, PITS } from './PitField';
import { getField, listArcs, ThrowField, type ThrowPlace, THROWS, WIDTH } from './ThrowField';
import { Implement } from './Implement';
import { t } from '@/i18n/t';

/** Salto em altura também pode ter sido configurado como medida */
export type MarkPlace = Extract<Venue, PitPlace | ThrowPlace | 'bar' | 'pole'>;

export interface Mark {
  /** O número da tentativa */
  number: number;
  /** Nulo quando não valeu: não aparece no lugar da prova */
  meters: number | null;
}

interface MarksVenueProps {
  place: MarkPlace;
  marks: Mark[];
  /** Quantos metros cabem no desenho. Sem isto, sai da melhor marca. */
  scale?: number;
  /** A que está em jogo, com a trena: o número da tentativa */
  focus?: number;
  /** Em cima da trena: "vale esta", "1,53 m" */
  tag?: string;
  /** O desenho em palavras, para quem não o vê */
  label: string;
  /** Quem salta ou lança */
  isWoman?: boolean;
  color?: number;
  className?: string;
}

type RealMark = Mark & { meters: number };
interface GroundProps extends Pick<MarksVenueProps, 'focus' | 'tag' | 'scale'> {
  id: string;
  marks: RealMark[];
}

/** O melhor resultado fica a uma folga da borda */
const ROOM = 0.86;
/** Sem marca nenhuma, o desenho mostra até aqui */
const EMPTY_PIT = { sand: 6, triple: 12 };

const JUMPS: MarkPlace[] = ['sand', 'triple', 'bar', 'pole'];
/** O resto é lançamento */
export const isJump = (place: MarkPlace) => JUMPS.includes(place);
export const isPit = (place: MarkPlace): place is PitPlace => place === 'sand' || place === 'triple';

/** Quantos metros cabem no desenho */
export function getScale(place: PitPlace | ThrowPlace, meters: number[]) {
  const best = Math.max(0, ...meters);
  return best ? Math.max(best / ROOM, 2) : isPit(place) ? EMPTY_PIT[place] : THROWS[place].scale;
}

const percent = (value: number, total: number) => `${value / total * 100}%`;

/**
 * As marcas no lugar da prova: a areia ou o campo.
 * Só a distância é de verdade. Para que lado foi, ninguém anota: quem escolhe é a ordem das tentativas.
 */
export function MarksVenue({ place, marks, scale, focus, tag, label, isWoman, color = 0, className }: MarksVenueProps) {
  const id = useId().replace(/:/g, '');
  const real = marks.filter((mark): mark is RealMark => mark.meters !== null);
  if (place === 'bar' || place === 'pole') {
    const best = Math.max(0, ...real.map(({ meters }) => meters));
    return <BarVenue place={place} bar={Math.round(best * 100)} label={label} isWoman={isWoman} className={className} />;
  }
  const ground = { id, marks: real, scale, focus, tag };
  return (
    <div className={cn('field', `field-${place}`, className)} role="img" aria-label={label} style={paint(color)}>
      {isPit(place) ? <PitMarks place={place} {...ground} /> : <ThrowMarks place={place} {...ground} />}
      <span className="field-athlete">
        <Figure pose={isPit(place) ? 'run' : 'throw'} isWoman={isWoman} />
        {!isPit(place) && <Implement place={place} />}
      </span>
    </div>
  );
}

const PIT_HEIGHT = 108;
const FOOTPRINTS_ROOM = 8;
/** O salto em jogo cai no meio, em frente à tábua, e os outros em volta */
const PIT_ROWS = { focus: 53, others: [69, 37, 84, 22, 69, 37] };

/** A trena, da linha até a marca */
export const Tape = ({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) => {
  const line = `M${from.x} ${from.y}L${to.x} ${to.y}`;
  return <><path d={line} stroke={M.ink} strokeWidth="6" opacity=".85" /><path d={line} stroke={M.focus} strokeWidth="3.500" /></>;
};

/** Trena menor do que a etiqueta */
const SHORT_TAPE = 100;

/** Em cima da trena ou, se ela é curta demais, no alto, em frente à marca */
const Tag = ({ from, to, part, height, children }: { from: number; to: { x: number; y: number }; part: number; height: number; children: string }) => {
  const isShort = to.x - from < SHORT_TAPE;
  return <span className={cn('field-tag', isShort && 'is-short')} style={{ left: percent(isShort ? to.x : from + (to.x - from) * part, WIDTH), top: percent(isShort ? 13 : to.y, height) }}>{children}</span>;
};

function PitMarks({ id, place, marks, scale = getScale(place, marks.map(({ meters }) => meters)), focus, tag }: GroundProps & { place: PitPlace }) {
  const { zero, far, pit: firstPit } = PITS[place];
  const getX = (meters: number) => zero + (far - zero) * Math.min(meters / scale, 1);
  // Areia do triplo: começa sempre no mesmo lugar, e só recua quando uma marca cairia na pista
  const pit = place === 'triple' ? Math.min(firstPit, ...marks.map(({ meters }) => getX(meters) - FOOTPRINTS_ROOM)) : firstPit;
  const others = marks.filter(({ number }) => number !== focus);
  const points = marks.map(mark => ({ number: mark.number, x: getX(mark.meters), y: mark.number === focus ? PIT_ROWS.focus : PIT_ROWS.others[others.indexOf(mark) % 6] }));
  const target = points.find(({ number }) => number === focus);
  return (
    <>
      <svg viewBox={`0 0 ${WIDTH} ${PIT_HEIGHT}`} aria-hidden>
        <PitField id={id} place={place} height={PIT_HEIGHT} pit={pit} />
        {target && <Tape from={{ x: zero, y: target.y }} to={target} />}
        {points.map(({ number, x, y }) => <Footprints key={number} x={x} y={y} isOnTrack={x < pit - 4} />)}
      </svg>
      {target && tag && <Tag from={zero} to={target} part={place === 'triple' ? 0.72 : 0.5} height={PIT_HEIGHT}>{tag}</Tag>}
    </>
  );
}

const FIELD_HEIGHT = 104;
const RULER = 16;
const MIDDLE = FIELD_HEIGHT / 2;
/** O lançamento em jogo cai no meio, e os outros em volta: marcas parecidas não se cobrem */
const SIDES = [1, -1, 0.65, -0.65, 1];

function ThrowMarks({ id, place, marks, scale = getScale(place, marks.map(({ meters }) => meters)), focus, tag }: GroundProps & { place: ThrowPlace }) {
  const { x0, getX, getHalf, getPoint } = getField(place, scale);
  const height = FIELD_HEIGHT + RULER;
  const others = marks.filter(({ number }) => number !== focus);
  const points = marks.map(mark => ({ number: mark.number, ...getPoint(mark.meters, mark.number === focus ? 0 : SIDES[others.indexOf(mark) % SIDES.length]) }));
  const target = points.find(({ number }) => number === focus);
  return (
    <>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden>
        <ThrowField id={id} place={place} scale={scale} y={MIDDLE} height={FIELD_HEIGHT} />
        <rect y={FIELD_HEIGHT} width={WIDTH} height={RULER} fill={M.deep} />
        {target && <g transform={`translate(0 ${MIDDLE})`}><Tape from={{ x: x0, y: 0 }} to={target} /></g>}
      </svg>
      <Ruler scale={scale} getLeft={meters => { const x = getX(meters); return percent(x - 0.2 * getHalf(x), WIDTH); }} />
      {points.map(({ number, x, y }) => (
        <span key={number} className={cn('field-mark', number === focus && 'is-focus')} style={{ left: percent(x, WIDTH), top: percent(MIDDLE + y, height) }}>{number === focus && number}</span>
      ))}
      {target && tag && <Tag from={x0} to={{ x: target.x, y: MIDDLE }} part={0.26} height={height}>{tag}</Tag>}
    </>
  );
}

/** Quantos metros tem cada arco, embaixo do campo */
export function Ruler({ scale, getLeft }: { scale: number; getLeft: (meters: number) => string }) {
  const arcs = listArcs(scale);
  return (
    <span className="field-ruler" aria-hidden>
      {arcs.map(meters => <span key={meters} style={{ left: getLeft(meters) }}>{meters}{meters === arcs.at(-1) && ' m'}</span>)}
    </span>
  );
}

/** Onde cada tentativa de exemplo cai, em parte do que cabe no desenho */
const EXAMPLES = { pit: [0.6, 0.78, 0.68, 0.86, 0.54, 0.72], field: [0.47, 0.79, 0.6, 0.86, 0.73, 0.65] };

/** O lugar com uma marca de exemplo para cada tentativa, e a melhor em destaque */
export function AttemptsPreview({ place, attempts, isWoman = attempts % 2 === 1, className }: { place: MarkPlace | null; attempts: number; isWoman?: boolean; className?: string }) {
  const shown = place ?? 'sector';
  const examples = (shown === 'sand' || shown === 'triple' ? EXAMPLES.pit : EXAMPLES.field).slice(0, attempts);
  const longest = shown === 'bar' || shown === 'pole' ? 1.6 : getScale(shown, []);
  return (
    <MarksVenue
      place={shown}
      className={className}
      label={attempts === 1 ? t('Uma tentativa') : t`${attempts} tentativas, e vale a melhor`}
      marks={examples.map((part, index) => ({ number: index + 1, meters: part * longest }))}
      focus={examples.indexOf(Math.max(...examples)) + 1}
      tag={t('vale esta')}
      isWoman={isWoman}
      color={attempts}
    />
  );
}
