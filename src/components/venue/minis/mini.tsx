import type { ReactNode } from 'react';
import { MATERIALS as M } from '../materials';

/** Um lugar em 64 x 48. Recebe o gramado pronto, porque ele precisa de um id único na página. */
export type Mini = (grass: ReactNode) => ReactNode;

export const Floor = ({ color }: { color: string }) => <rect width="64" height="48" fill={color} />;
export const LINES = { fill: 'none', stroke: M.line, strokeWidth: 1.8 };
