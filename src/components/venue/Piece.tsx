import type { CSSProperties, ReactNode } from 'react';
import { ArrowDown, ArrowDownUp } from 'lucide-react';
import type { Seat } from '@/lib/heats';
import '@/styles/board.css';
import { DragRow } from './DragRow';
import { FLOOR_POSES, QUIMONO } from './poses';
import { t } from '@/i18n/t';

export interface PieceData {
  /** Sem nome, o lugar está livre */
  name?: string;
  /** "Nº 037, Porto Alegre" */
  detail?: ReactNode;
  /** "11,2 s" */
  result?: string;
  tone?: 'selected' | 'target' | 'muted' | 'you';
  /** O que acontece ao tocar, no lugar do detalhe: "Colocar aqui" */
  action?: string;
  /** Selo na ponta da placa, com o que a pessoa ganha ao ser tocada: "3º" */
  badge?: string;
  /** A mesma para todos da sede (`getTeamColors`) */
  color?: Tint;
  isWoman?: boolean;
  onPick?: () => void;
  /** Além do toque, também dá para arrastar */
  drag?: Seat;
}

/** Clara e escura de cada peça. O laranja fica de fora: é a cor da peça que está na mão. */
const COLORS: [string, string][] = [['#CF3430', '#8C1C1A'], ['#F7B500', '#A97700'], ['#2446A0', '#142A66'], ['#0B7A37', '#05481F'], ['#DE5A92', '#992C5E'], ['#3A464D', '#161D21']];
/** O número da cor da sede, ou a clara e a escura já prontas */
export type Tint = number | [front: string, back: string];
export function paint(color: Tint = 0) {
  const [front, back] = typeof color === 'number' ? COLORS[color % COLORS.length] : color;
  return { '--front': front, '--back': back } as CSSProperties & Record<'--front' | '--back', string>;
}

/** A mesma sede com a mesma cor em toda tela */
export function getTeamColors(teams: string[]) {
  const names = [...new Set(teams)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return (team: string) => Math.max(0, names.indexOf(team));
}

const POSES = {
  ...FLOOR_POSES,
  /** Braço e perna de trás, os da frente, o tronco, a cabeça e o rabo de cavalo */
  set: ['M14 15 12.500 30 3 38.500M33 21l6.500 18', 'M15 15.500 27 26.500 18 38.500h4M32 21l2.500 18.500', 'M15 14.500 31 19', 40, 14, 'M37 9.500Q32 3.500 26.500 6.500'],
  run: ['M29 16l8 6.500L43 17M21 28l-7 6L4 33', 'M21 28l11 2-2 9.500h4M28 16 18 20l-6-5.500', 'M28 17l-6 10', 33, 7, 'M29 4.500Q23 1 19.500 7'],
  /** O cabelo voa acima dos braços: entre a cabeça e o braço, ninguém o via */
  win: ['M25 18l11-6 3-8M23 29l-10 5-6 6', 'M23 29l8 4-1 7M25 18 13 13 9 5', 'M25 18.500 23.500 28', 26, 8, 'M24.500 3.500Q22 -4.500 14 -4M22.500 4.500Q19 -1 14 -4'],
  stand: ['M27 18l5 8-1 6M25 28l2 11h4', 'M21 18l-5 8 1 6M22 28l-2 11h-4', 'M23.500 17.500v9', 23.5, 8, 'M27 5Q33 5.500 31.500 13.500'],
  /** Braço de trás no alto, com o que vai ser lançado na mão */
  throw: ['M24 18l-9-2-6-8M20 28l-7 6-5 7', 'M24 18l10-2 5-6M20 28l10 4 2 8h4', 'M24 18.500 20.500 27', 27, 8.5, 'M24 4.500Q18 2 16.500 8'],
  /** De costas, por cima da barra */
  flop: ['M17 19l-9-7-6 5', 'M17 19.500l-8-2-6 8M28 14l8-5 6 2', 'M17 18.500Q22 11.500 28.500 14', 38, 19.5, 'M42.500 21Q45 28 40 31'],
} as const;
export type Pose = 'swim' | keyof typeof POSES;

/** A figura e, por baixo, o recorte dela: é o recorte que vira o buraco do encaixe */
export function Figure({ pose, isHole, isWoman }: { pose: Pose; isHole?: boolean; isWoman?: boolean }) {
  if (pose === 'swim') {
    // Vista de cima, a mulher tem o coque dentro da touca
    const cut = <><ellipse cx="24" cy="21.500" rx="20.500" ry="19" />{isWoman && <ellipse cx="4" cy="21.500" rx="7.500" ry="8.500" />}</>;
    return (
      <svg viewBox="0 0 46 44" className="board-fig" aria-hidden>
        {!isHole && <path className="board-wave" d="M1 11Q-4 22 1 33" />}
        <g className="board-edge" transform="translate(0 3)">{cut}</g>
        <g className="board-cut">{cut}</g>
        {isHole && <path className="board-ring" d="M39.500 10A20.500 19 0 1 0 39.500 33.500" />}
        {!isHole && (
          <g className="board-body">
            {isWoman && <><ellipse className="board-back" cx="4.500" cy="22.500" rx="5.500" ry="6.500" /><ellipse className="board-front" cx="4.500" cy="21" rx="5.500" ry="6" /></>}
            <ellipse className="board-back" cx="24" cy="22.500" rx="18" ry="16.500" />
            <ellipse className="board-front" cx="24" cy="20.500" rx="18" ry="16" />
            <path className="board-strap" d="M37 11C29 5 12 7 11 20.500S29 36 37 30" />
            <path className="board-shine" d="M18 13q5-2.500 10-1.500" />
            <path className="board-lens" d="M34.500 12a4 4 0 0 1 8 0v3a4 4 0 0 1-8 0zM34.500 26a4 4 0 0 1 8 0v3a4 4 0 0 1-8 0z" />
          </g>
        )}
      </svg>
    );
  }
  const [back, front, trunk, x, y, hair] = POSES[pose];
  const draw = (grow: number) => (
    <>
      {isWoman && <path className="board-back" strokeWidth={4 + grow} d={hair} />}
      <path className="board-back" strokeWidth={6 + grow} d={back} />
      <path className="board-front" strokeWidth={6.5 + grow} d={front} />
      <path className="board-front" strokeWidth={10.5 + grow} d={`${trunk}M${x} ${y}h.01`} />
    </>
  );
  return (
    <svg viewBox="0 0 46 44" className="board-fig is-runner" aria-hidden>
      <g className="board-edge" transform="translate(0 2.500)">{draw(isHole ? 1.5 : 5)}</g>
      <g className="board-cut">{draw(isHole ? 1.5 : 5)}</g>
      {!isHole && <g className="board-body">{draw(0)}{pose === 'punch' && QUIMONO}</g>}
    </svg>
  );
}

interface PieceProps extends PieceData {
  figure: ReactNode;
  /** O mesmo desenho, vazado: aparece quando o lugar está livre */
  hole: ReactNode;
}

/** Uma pessoa ou equipe: a figura recortada e a placa com o nome. Sem nome, é o encaixe vazio. */
export function Piece({ name, detail, result, tone, action, badge, color, figure, hole }: PieceProps) {
  const second = action ?? detail;
  return (
    <span className={`board-piece ${name ? '' : 'is-hole'}`} style={name ? paint(color) : undefined}>
      {name ? figure : hole}
      <span className="board-plate">
        <span className="board-text">
          <span className="board-name">{name ?? t('Livre')}</span>
          {second && <span className={`board-second ${action ? 'is-action' : ''}`}>{second}</span>}
        </span>
        {result && <strong className="board-result">{result}</strong>}
      </span>
      {badge ? <span className="board-seal is-text">{badge}</span> : tone === 'target' && (
        <span className="board-seal" aria-hidden>{name ? <ArrowDownUp className="board-icon" /> : <ArrowDown className="board-icon" />}</span>
      )}
    </span>
  );
}

interface SpotProps extends PieceData {
  figure: ReactNode;
  hole: ReactNode;
  className?: string;
  children?: ReactNode;
}

/** Um lugar do tabuleiro: o encaixe, a peça em cima dele e o toque */
export function Spot({ figure, hole, className = '', children, ...piece }: SpotProps) {
  const { name, result, tone, onPick, drag } = piece;
  const Row = drag ? DragRow : onPick ? 'button' : 'div';
  return (
    <Row
      {...(onPick && { type: 'button' as const, onClick: onPick, 'aria-pressed': tone === 'selected' })}
      {...(drag && { seat: drag })}
      className={`board-row ${drag ? 'can-move' : ''} ${tone ? `is-${tone}` : ''} ${result ? 'is-done' : ''} ${className}`}
    >
      {children}
      <span className="board-spot">
        {name && tone === 'selected' && <span className="board-under" aria-hidden><Piece figure={hole} hole={hole} /></span>}
        <Piece key={`${name}${result}`} {...piece} figure={figure} hole={hole} />
      </span>
    </Row>
  );
}
