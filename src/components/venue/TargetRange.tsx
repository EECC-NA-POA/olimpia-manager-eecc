import { type ButtonHTMLAttributes, type CSSProperties, type ReactNode, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Check, Plus } from 'lucide-react';
import { getPositionLabel, getTargetWords, readLane, type TargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import '@/styles/board.css';
import '@/styles/boards/range.css';
import { Figure, paint, type PieceData, Spot } from './Piece';
import { TargetFace } from './TargetFace';

/** Cabem até 6 alvos em uma linha. Daí em diante são duas. */
const ROW = 6;
/** Largura de cada alvo, pelo número deles na linha */
const FACE_SIZES = [88, 88, 88, 74, 58, 48];

export type RangeRules = Pick<TargetRules, 'venue' | 'targets' | 'perTarget' | 'shots' | 'values'>;

export interface RangeTarget {
  number: number;
  /** Um por vaga: já tem alguém? */
  people: boolean[];
  /** Com alguém na mão. `target`: cabe mais um. `full`: só dá para abrir e trocar. */
  tone?: 'target' | 'full';
  isOpen?: boolean;
  isDone?: boolean;
  /** No lugar dos bonequinhos: "2 de 6" */
  status?: string;
  /** Para quem não vê o desenho */
  label: string;
  onPick?: () => void;
  /** Soltar a pessoa em cima do alvo */
  drop?: { id: string; onDrop: () => void };
}

const Person = ({ isIn }: { isIn: boolean }) => (
  <svg viewBox="0 0 10 14" className={isIn ? 'is-in' : ''} aria-hidden><circle cx="5" cy="3.400" r="2.500" /><path d="M1 13V10.500Q1 7.300 5 7.300T9 10.500V13Z" /></svg>
);

function DropColumn({ drop, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { drop: NonNullable<RangeTarget['drop']> }) {
  const { setNodeRef, isOver } = useDroppable({ id: drop.id, data: { onDrop: drop.onDrop } });
  return <button ref={setNodeRef} {...props} className={`${className} ${isOver ? 'is-over' : ''}`} />;
}

interface TargetRowProps {
  rules: RangeRules;
  targets: RangeTarget[];
  /** Embaixo do alvo aberto sai a faixa até a linha de tiro */
  hasStrip?: boolean;
}

/** Os alvos lado a lado, como quem atira vê */
export function TargetRow({ rules: { venue, values }, targets, hasStrip }: TargetRowProps) {
  const columns = targets.length <= ROW ? targets.length : Math.ceil(targets.length / 2);
  return (
    <div className="range-row" style={{ '--columns': columns, '--size': `${FACE_SIZES[columns - 1]}px` } as CSSProperties}>
      {targets.map(({ number, people, tone, isOpen, isDone, status, label, onPick, drop }, index) => {
        const isFront = index >= targets.length - columns;
        const className = `range-target ${isOpen ? 'is-open' : ''} ${hasStrip && isFront ? 'has-strip' : ''} ${tone ? `is-${tone}` : ''} ${isDone ? 'is-done' : ''}`;
        const content = (
          <>
            <TargetFace venue={venue} values={values} />
            {tone === 'target' && <span className="range-mark is-add" aria-hidden><Plus /></span>}
            {isDone && <span className="range-mark" aria-hidden><Check /></span>}
            <span className="range-plate" aria-hidden>{number}</span>
            <span className="range-people" aria-hidden>
              {tone === 'full' ? <b>cheio</b> : status ? <b>{status}</b> : people.map((isIn, place) => <Person key={place} isIn={isIn} />)}
            </span>
          </>
        );
        if (!onPick) return <div key={number} className={className}>{content}</div>;
        const props = { type: 'button' as const, onClick: onPick, 'aria-label': label, 'aria-pressed': !!isOpen, className };
        return drop ? <DropColumn key={number} {...props} drop={drop}>{content}</DropColumn> : <button key={number} {...props}>{content}</button>;
      })}
    </div>
  );
}

const getGround = (venue: RoundVenue | null) => `is-${venue ?? 'target'}`;

/** O chão, a cerca do fundo e a linha de onde se atira */
export const RangeFrame = ({ venue, className = '', children }: { venue: RoundVenue | null; className?: string; children: ReactNode }) => (
  <div className={`board board-range ${getGround(venue)} ${className}`}>{children}</div>
);

export interface RangeSeat extends PieceData { lane: number }

interface TargetRangeProps {
  rules: RangeRules;
  /** Todos os lugares de um turno. Sem nenhum, sobra só a moldura, com `children`. */
  seats: RangeSeat[];
  label: string;
  /** Quem espera, fora da linha */
  children?: ReactNode;
}

/** A linha de tiro com as pessoas: toca-se no alvo ou na letra */
export function TargetRange({ rules, seats, label, children }: TargetRangeProps) {
  const { venue, perTarget } = rules;
  const { place } = getTargetWords(venue, rules.shots);
  const [open, setOpen] = useState<number | null>(null);
  const numbers = [...new Set(seats.map(({ lane }) => readLane(lane).target))].sort((a, b) => a - b);
  const getSeats = (target: number) => seats.filter(({ lane }) => readLane(lane).target === target);

  // O alvo de quem está na mão abre sozinho. Depois disso, vale o que a pessoa tocar.
  const handLane = seats.find(({ tone }) => tone === 'selected')?.lane ?? null;
  const [lastHand, setLastHand] = useState(handLane);
  if (handLane !== lastHand) {
    setLastHand(handLane);
    if (handLane !== null) setOpen(readLane(handLane).target);
  }

  const isSingle = perTarget === 1;
  const shown = open !== null && numbers.includes(open) ? open : numbers[0];
  const rows = isSingle ? seats : getSeats(shown);
  const hasHand = seats.some(({ tone }) => tone === 'target' || tone === 'selected');
  const placeName = `${place.one.charAt(0).toUpperCase()}${place.one.slice(1)}`;

  const targets = numbers.map((number): RangeTarget => {
    const own = getSeats(number);
    const taken = own.filter(({ name }) => name).length;
    const free = own.find(({ name, tone }) => !name && tone === 'target');
    const isFull = taken === own.length;
    const pick = () => {
      if (isSingle) own[0].onPick?.();
      else { setOpen(number); free?.onPick?.(); }
    };
    return {
      number,
      people: own.map(({ name }) => !!name),
      tone: free ? 'target' : hasHand && isFull && !isSingle && !own.some(({ tone }) => tone === 'selected') ? 'full' : undefined,
      isOpen: isSingle ? own[0].tone === 'selected' : number === shown,
      isDone: taken > 0 && own.every(({ name, result }) => !name || result),
      label: `${placeName} ${number}, ${taken} de ${own.length} com gente${free ? '. Colocar aqui' : ''}`,
      onPick: isSingle && !own[0].onPick ? undefined : pick,
      drop: free && { id: `alvo:${label}:${number}`, onDrop: pick },
    };
  });

  return (
    <RangeFrame venue={venue}>
      {children}
      {numbers.length > 0 && (
        <div className="range-field">
          {(!isSingle || numbers.length <= ROW) && <TargetRow rules={rules} targets={targets} hasStrip={!isSingle} />}
          <div className="range-line" aria-hidden />
          <ol className="range-spots" aria-label={isSingle ? label : `${label}, ${place.one} ${shown}`}>
            {rows.map(({ lane, ...person }) => {
              const { target, position } = readLane(lane);
              return (
                <li key={lane} className="board-lane">
                  <Spot {...person} figure={<Figure pose="stand" isWoman={person.isWoman} />} hole={<Figure pose="stand" isHole />}>
                    {isSingle && numbers.length > ROW && <TargetFace venue={venue} className="is-small" />}
                    <span className={`board-number ${isSingle ? 'is-place' : ''}`}>
                      {isSingle ? <><span className="sr-only">{placeName} </span>{target}</> : getPositionLabel(venue, position)}
                    </span>
                  </Spot>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </RangeFrame>
  );
}

/** A linha de tiro sem nomes, para escolher quantos alvos e quantas pessoas */
export function RangePreview({ rules }: { rules: RangeRules }) {
  const { venue, targets, perTarget } = rules;
  const { place } = getTargetWords(venue, rules.shots);
  const people = Array.from({ length: perTarget }, () => true);
  const description = `${targets} ${targets === 1 ? place.one : place.many}, com ${perTarget} ${perTarget === 1 ? 'pessoa' : 'pessoas'} em cada ${place.isMasculine ? 'um' : 'uma'}`;
  return (
    <div role="img" aria-label={description}>
      <RangeFrame venue={venue} className="is-range-preview">
        <div className="range-field">
          <TargetRow
            rules={rules}
            targets={Array.from({ length: targets }, (_, index) => ({ number: index + 1, people, label: '', isOpen: index === 0 && perTarget > 1 }))}
            hasStrip={perTarget > 1}
          />
          <div className="range-line" aria-hidden />
          <div className="range-crowd" aria-hidden>
            {(perTarget > 1 ? people : Array.from({ length: Math.min(targets, ROW) })).map((_, index) => (
              <span key={index} style={paint(index)}>
                <Figure pose="stand" isWoman={index % 2 === 0} />
                <b>{perTarget > 1 ? getPositionLabel(venue, index + 1) : index + 1}</b>
              </span>
            ))}
          </div>
        </div>
      </RangeFrame>
    </div>
  );
}

/** O lugar de uma pessoa, para ela se achar: o alvo dela aceso e a letra acesa na linha */
export function RangeMini({ rules, lane, isWoman, label }: { rules: RangeRules; lane: number; isWoman?: boolean; label: string }) {
  const { venue, perTarget } = rules;
  const { target, position } = readLane(lane);
  // Só os vizinhos: com 12 alvos na linha, o dela ficaria pequeno demais
  const first = Math.max(1, Math.min(target - 1, rules.targets - 2));
  const numbers = Array.from({ length: Math.min(3, Math.max(rules.targets, target)) }, (_, index) => first + index);
  return (
    <div role="img" aria-label={label}>
      <RangeFrame venue={venue} className="is-range-mini">
        <div className="range-field">
          <TargetRow rules={rules} targets={numbers.map(number => ({ number, people: [], label: '', isOpen: number === target }))} hasStrip />
          <div className="range-line" aria-hidden />
          <div className="range-crowd" aria-hidden>
            {perTarget > 1
              ? Array.from({ length: Math.max(perTarget, position) }, (_, index) => (
                <span key={index} className={index + 1 === position ? 'is-you' : ''} style={paint(3)}>
                  {index + 1 === position && <Figure pose="stand" isWoman={isWoman} />}
                  <b>{getPositionLabel(venue, index + 1)}</b>
                </span>
              ))
              : <span className="is-you" style={paint(3)}><Figure pose="stand" isWoman={isWoman} /></span>}
          </div>
        </div>
      </RangeFrame>
    </div>
  );
}

