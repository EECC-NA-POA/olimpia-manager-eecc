import { useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import type { Pair, Side, SportVenue } from '@/lib/sports';
import { MeasureKeypad } from '../MeasureKeypad';
import { Main, Screen, Third } from './parts';

interface AskPairProps {
  id: string;
  title: string;
  venue: SportVenue;
  pieces: (CourtSide | null)[];
  names: [string, string];
  /** "gols", "pontos", "pênaltis" */
  noun: string;
  intro?: string;
  /** O que dizer se o placar não serve */
  isDraw?: (pair: Pair) => string | undefined;
  onDone: (pair: Pair) => void;
  onBack?: () => void;
  onClose: () => void;
  /** Embaixo do teclado, enquanto nada foi digitado */
  extra?: { label: string; onClick: () => void };
}

/** Um número de cada lado, um por vez, com o teclado grande. Tocar em um lado volta para ele. */
export function AskPair({ id, title, venue, pieces, names, noun, intro = '', isDraw, onDone, onBack, onClose, extra }: AskPairProps) {
  const [digits, setDigits] = useState<[string, string]>(['', '']);
  const [side, setSide] = useState<Side>(0);
  const [problem, setProblem] = useState<string>();
  const change = (text: string) => { setProblem(undefined); setDigits(side === 0 ? [text, digits[1]] : [digits[0], text]); };
  const enter = () => {
    if (!digits[side]) return;
    if (side === 0 && !digits[1]) return setSide(1);
    if (!digits[0]) return setSide(0);
    const pair: Pair = [Number(digits[0]), Number(digits[1])];
    const found = pair[0] === pair[1] ? isDraw?.(pair) : undefined;
    if (found) setProblem(found);
    else onDone(pair);
  };
  return (
    <Screen id={id} title={title} question={`${names[side]}: quantos ${noun}?`} onBack={onBack} onClose={onClose}>
      <p role="status" className={`h-6 shrink-0 truncate text-base leading-6 ${problem ? 'font-bold text-red-700' : ''}`}>{problem ? `${problem} Confira.` : `${intro}Digite e toque em OK.`}</p>
      <CourtBoard
        venue={venue} label={title} className="game-board is-low"
        sides={[0, 1].map(index => ({
          ...pieces[index],
          ...(digits[index] || index !== side ? { result: digits[index] || '?' } : {}),
          ...(index === side && { tone: 'target' as const, badge: digits[index] || '?', result: undefined }),
          ...(index !== side && { onPick: () => setSide(index as Side) }),
        })) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 gap-2 pt-1">
        <MeasureKeypad digits={digits[side]} onChange={change} onEnter={enter} isPaused={false} maxDigits={3} allowsZero />
        <Main onClick={enter} isDisabled={!digits[side]}>{digits[side] ? `OK, ${digits[side]} ${noun}` : `Digite os ${noun}`}</Main>
        {extra && <Third onClick={extra.onClick}>{extra.label}</Third>}
      </div>
    </Screen>
  );
}
