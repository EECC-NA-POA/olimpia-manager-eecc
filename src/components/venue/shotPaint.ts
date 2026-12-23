import type { CSSProperties } from 'react';
import type { RoundVenue } from '@/lib/venues';
import { MATERIALS as M } from './materials';

const PAPER = '#FFFDF6';
const paint = (background: string, color: string, edge = '#0000004D'): CSSProperties => ({ backgroundColor: background, color, boxShadow: `inset 0 0 0 1.5px ${edge}` });
const MISSED = paint(M.miss, M.line);

/** Do 10 ao 1: dois anéis de cada cor */
const RINGS = [paint(M.gold, M.ink), paint(M.ringRed, M.line), paint(M.ringBlue, M.ink), paint(M.ringBlack, M.line), paint(M.line, M.ink, M.ink)];

/** A cor do que foi lançado: a mesma no anel, na tecla e no quadrinho */
export function getShotPaint(venue: RoundVenue | null, shot: string): CSSProperties {
  if (shot === 'M' || shot === '0') return MISSED;
  const value = shot === 'X' ? 10 : Number(shot);
  if (venue === 'range') return value >= 7 ? paint(M.ringBlack, M.line) : paint(M.card, M.ink, '#8A7440');
  if (venue === 'pegs') return paint(M.plank, M.ink);
  if (venue === 'target') return RINGS[Math.floor((10 - value) / 2)] ?? RINGS[4];
  return paint(PAPER, M.ink, '#8A7440');
}
