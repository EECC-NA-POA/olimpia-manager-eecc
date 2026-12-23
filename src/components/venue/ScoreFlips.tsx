import type { Pair, Side } from '@/lib/sports';
import '@/styles/board.css';
import '@/styles/boards/court.css';

/** Um número do placar de virar */
export const Flip = ({ value }: { value: number }) => (
  <span className={`board-flip score-flip ${value > 99 ? 'is-long' : ''}`}>{String(value).split('').map((digit, index) => <span key={`${index}${digit}`} className="board-digit">{digit}</span>)}</span>
);

/** Em cima da quadra, um número de cada lado da linha do meio. O texto em volta diz o mesmo para quem não vê a tela. */
export const ScoreFlips = ({ score: [a, b], left = 0 }: { score: Pair; left?: Side }) => (
  <span className={`score-flips ${Math.max(a, b) < 10 ? 'is-short' : ''}`} aria-hidden><Flip value={left === 0 ? a : b} /><Flip value={left === 0 ? b : a} /></span>
);

/** No lugar do placar: "W.O." ou o golpe da luta */
export const FlipWord = ({ children, side }: { children: string; side?: Side }) =>
  <span className="board-flip flip-word" style={side === undefined ? undefined : { left: side === 0 ? '25%' : '75%' }} aria-hidden>{children}</span>;
