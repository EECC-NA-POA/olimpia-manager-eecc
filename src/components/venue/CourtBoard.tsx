import { type CSSProperties, type ReactNode, useId } from 'react';
import { type EventModality, isTeamModality } from '@/hooks/useEventModalities';
import { isWomenOnly } from '@/lib/gender';
import type { Side, SportVenue } from '@/lib/sports';
import '@/styles/boards/court.css';
import { Fighter, Player } from './CourtPlayer';
import { COURTS, SUITS } from './courts';
import { paint, type PieceData, Spot, type Tint } from './Piece';

export interface CourtSide extends PieceData {
  /** Quantos são na dupla ou na equipe. Sem dizer, a raquete mostra um de cada lado, e os outros, todos. */
  people?: number;
}

/** A mesa fica no alto do quadro. Sem placa nem placar embaixo, ela chega mais perto e vai para o meio. */
function getFrame(venue: SportVenue, isWhole?: boolean) {
  const { zoom } = COURTS[venue];
  if (!zoom || isWhole) return { left: 0, top: 0, width: 164, height: 184, fit: zoom ? 'meet' : 'slice' };
  return { left: 164 - 164 / zoom, top: 60 - 92 / zoom, width: 164 / zoom, height: 184 / zoom, fit: 'meet' };
}

/** Na mesa pequena (`is-close`) sobra lugar dos dois lados: o placar vai ali, sem esconder as pedras, as cartas ou as mãos */
export const getTableClass = (venue: SportVenue) => {
  const { zoom } = COURTS[venue];
  return !zoom ? '' : zoom > 1.4 ? 'is-table is-close' : 'is-table';
};

interface CourtGroundProps {
  venue: SportVenue;
  /** O quadro inteiro, com as placas ou o placar em cima */
  isWhole?: boolean;
  /** Deforma para caber, como na mesa do grupo */
  isStretched?: boolean;
  className?: string;
}

/** O lugar visto de cima, sem ninguém */
export function CourtGround({ venue, isWhole, isStretched, className = '' }: CourtGroundProps) {
  const id = useId().replace(/:/g, '');
  const { floor, ground, half, middle, zoom } = COURTS[venue];
  const { left, top, width, height, fit } = getFrame(venue, isWhole);
  return (
    <svg viewBox={`${left} ${top} ${2 * width} ${height}`} preserveAspectRatio={isStretched ? 'none' : `xMidYMid ${fit}`} className={`court-ground ${className}`} style={zoom ? { background: floor } : undefined} aria-hidden>
      <rect width="328" height="184" fill={floor} />
      {ground?.(`${id}g`)}
      <g id={id}>{half}</g>
      <use href={`#${id}`} transform="translate(328 0) scale(-1 1)" />
      {middle}
    </svg>
  );
}

const SKIN = ['#E9B48A', '#8D5A3B'];

interface CourtPlayersProps extends Pick<CourtSide, 'people' | 'isWoman'>, Pick<CourtGroundProps, 'isWhole'> {
  venue: SportVenue;
  isRight?: boolean;
  color?: Tint;
  /** Sem a placa com o nome embaixo */
  isUnnamed?: boolean;
}

/** Quem está em uma metade. Sem dizer quem é, uma mulher e um homem, em sequência. */
export function CourtPlayers({ venue, isRight, people, isWoman, color, isUnnamed, isWhole }: CourtPlayersProps) {
  const { players, pair, isAnySize, scale, isLight, gear, pose, pieces, drop = 0 } = COURTS[venue];
  const { left, top, width, height, fit } = getFrame(venue, isWhole);
  const isMany = people === undefined ? isAnySize : people > 1;
  // Na queda de braço os dois usam o braço direito: a direita é a esquerda girada, e não o espelho dela
  const isTurned = isRight && venue === 'arm';
  return (
    <svg viewBox={`${isRight ? 0 : left} ${top} ${width} ${height}`} preserveAspectRatio={`${isRight ? 'xMinYMid' : 'xMaxYMid'} ${fit}`} className={`court-players ${isLight ? 'is-light' : ''}`} style={paint(color)} aria-hidden>
      <g className="court-pull"><g transform={isTurned ? 'rotate(180 82 58)' : isRight ? 'translate(164 0) scale(-1 1)' : undefined}>
        {pieces?.[isRight ? 1 : 0]}
        {(isMany && pair ? pair : players).slice(0, isAnySize ? people : undefined).map(([x, y, turn = 0], index) => {
          const order = isRight ? index + 1 : index;
          const look = { isWoman: isWoman ?? order % 2 === 0, skin: SKIN[order % 3 === 1 ? 1 : 0] };
          return (
            <g key={index} transform={`translate(${x} ${isUnnamed ? y + drop : y}) rotate(${turn}) scale(${scale})`}>
              {SUITS[venue] || venue === 'tug' ? <Fighter {...look} hasSleeves={venue === 'judo' || venue === 'tatami'} /> : <Player {...look} racket={gear} pose={pose} turn={isTurned ? 180 : turn} />}
            </g>
          );
        })}
      </g></g>
    </svg>
  );
}

export interface CourtSceneProps {
  venue: SportVenue;
  modality: Pick<EventModality, 'tipo_modalidade' | 'categoria'>;
  className?: string;
}

/** A quadra com gente dos dois lados, sem dizer quem é */
export const CourtScene = ({ venue, modality, className = '' }: CourtSceneProps) => (
  <div className={`relative aspect-[328/184] overflow-hidden ${className}`} aria-hidden>
    <CourtGround venue={venue} />
    {[0, 1].map(side => (
      <span key={side} className={`absolute inset-y-0 w-1/2 ${side === 1 ? 'right-0' : 'left-0'}`}>
        <CourtPlayers venue={venue} isRight={side === 1} people={isTeamModality(modality) ? undefined : 1} isWoman={isWomenOnly(modality.categoria)} color={(SUITS[venue] ?? [0, 2])[side]} isUnnamed />
      </span>
    ))}
  </div>
);

const ORANGE: Tint = ['#EE7E01', '#994F00'];
/** Maiúscula ocupa mais */
const measure = (words: string[]) => [...words.join(' ')].reduce((sum, letter) => sum + (letter === letter.toLowerCase() ? 1 : 1.35), 0);
/** Em tela estreita não cabe em duas linhas de `room` letras: vai em três, menores */
export const isLongName = (name = '', room = 13) => name.length > 20
  || !name.split(/\s/).some((_, index, words) => [words.slice(0, index), words.slice(index)].every(line => measure(line) <= room));

export interface CourtBoardProps {
  venue: SportVenue;
  /** Esquerda e direita. Nulo é só o chão, e sem `name` o lado está livre. `muted` é a vaga, sem ninguém em quadra. `you` com cor veste a cor. */
  sides: [CourtSide | null, CourtSide | null];
  /** "Jogo 3, quadra 1" */
  label: string;
  /** Cabo de guerra: para que lado a fita foi */
  pulledTo?: Side;
  className?: string;
  /** Em cima da linha do meio */
  children?: ReactNode;
}

/** O lugar do jogo com um lado para cada um. A metade inteira é o botão. */
export function CourtBoard({ venue, sides, label, pulledTo, className = '', children }: CourtBoardProps) {
  const { rim, hole, players } = COURTS[venue];
  // No cabo de guerra as equipes chegam até o meio: abrem lugar para o placar
  const isApart = venue === 'tug' && !!children;
  return (
    <div
      role="group"
      aria-label={label}
      className={`board court ${getTableClass(venue) || (players.length === 1 ? 'is-solo' : '')} ${isApart ? 'is-apart' : ''} ${pulledTo === undefined ? '' : `is-pulled-${pulledTo}`} ${className}`}
      style={{ '--rim': rim, '--hole': hole, '--hole-side': '#0004', '--shade': '#0000003d' } as CSSProperties}
    >
      <CourtGround venue={venue} isWhole />
      {sides.map((side, index) => side && (
        <Spot key={index} {...side} figure={null} hole={null} className={`court-side ${index === 1 ? 'is-right' : ''} ${side.drag ? '' : 'is-fixed'} ${isLongName(side.name) ? 'has-long-name' : ''} ${isLongName(side.name, side.result ? 9 : 11) ? 'is-tight' : ''}`}>
          {side.name && side.tone !== 'muted' && (
            <CourtPlayers venue={venue} isWhole isRight={index === 1} people={side.people} isWoman={side.isWoman} color={side.tone === 'selected' ? ORANGE : side.color ?? (side.tone === 'you' ? ORANGE : undefined)} />
          )}
        </Spot>
      ))}
      {children}
    </div>
  );
}
