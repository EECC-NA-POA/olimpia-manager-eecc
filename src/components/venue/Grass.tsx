import { MATERIALS as M } from './materials';

/** Gramado listrado. `id` precisa ser único na página. */
export const Grass = ({ id, width, height, y = 0, stripe = 32 }: { id: string; width: number; height: number; y?: number; stripe?: number }) => (
  <>
    <defs>
      <pattern id={id} width={stripe * 2} height="10" patternUnits="userSpaceOnUse" patternTransform="skewX(-10)">
        <rect width={stripe * 2} height="10" fill={M.grassA} /><rect x={stripe} width={stripe} height="10" fill={M.grassB} />
      </pattern>
    </defs>
    <rect y={y} width={width} height={height} fill={`url(#${id})`} />
  </>
);
