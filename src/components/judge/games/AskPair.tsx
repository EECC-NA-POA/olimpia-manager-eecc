import { useState } from 'react';
import { CourtBoard, type CourtSide } from '@/components/venue/CourtBoard';
import { useBackButton } from '@/hooks/useBackButton';
import { askHowMany } from '@/lib/gameText';
import type { Pair, Side, SportVenue } from '@/lib/sports';
import { MeasureKeypad } from '../MeasureKeypad';
import { Main, Screen, Third } from './parts';
import { t } from '@/i18n/t';

/** O que foi digitado e não chegou ao fim: sair e voltar não perde */
const unfinished = new Map<string, [string, string]>();

interface AskPairProps {
  /** Único por pergunta, com o jogo e quem joga */
  id: string;
  title: string;
  venue: SportVenue;
  pieces: (CourtSide | null)[];
  names: [string, string];
  /** Quais dos dois são uma dupla */
  pairs?: [boolean, boolean];
  /** "gols", "pontos", "pênaltis" */
  noun: string;
  intro?: string;
  /** Corrigindo, o que já estava lançado: vale até digitar outro */
  known?: Pair;
  /** O que dizer se o placar não serve */
  isDraw?: (pair: Pair) => string | undefined;
  onDone: (pair: Pair) => void;
  onBack?: () => void;
  /** Embaixo do teclado */
  extra?: { label: string; onClick: () => void };
}

/** Um número de cada lado, um por vez, com o teclado grande. Tocar em um lado volta para ele. */
export function AskPair({ id, title, venue, pieces, names, pairs, noun, intro = '', known, isDraw, onDone, onBack, extra }: AskPairProps) {
  const [digits, setDigits] = useState<[string, string]>(() => (!known && unfinished.get(id)) || ['', '']);
  const [side, setSide] = useState<Side>(0);
  useBackButton(side, () => setSide(0));
  /** O lado em que já tocou em OK */
  const [checked, setChecked] = useState<Side>();
  const [problem, setProblem] = useState<string>();
  const other: Side = side === 0 ? 1 : 0;
  const texts = digits.map((text, index) => text || (known ? String(known[index]) : ''));
  const isLast = digits[other] !== '' || checked === other;
  const change = (text: string) => {
    const next: [string, string] = side === 0 ? [text, digits[1]] : [digits[0], text];
    setProblem(undefined);
    setDigits(next);
    if (!known) unfinished.set(id, next);
  };
  const enter = () => {
    if (!texts[side]) return;
    if (!isLast) { setChecked(side); setSide(other); return; }
    const pair: Pair = [Number(texts[0]), Number(texts[1])];
    const found = pair[0] === pair[1] ? isDraw?.(pair) : undefined;
    if (found) return setProblem(found);
    unfinished.delete(id);
    onDone(pair);
  };
  return (
    <Screen id={id} title={title} question={askHowMany(names[side], noun, pairs?.[side])} onBack={side === 1 ? () => setSide(0) : onBack}>
      <p role="status" className={`min-h-6 shrink-0 text-base leading-6 ${problem ? 'font-bold text-red-700' : ''}`}>{problem ? t`${problem} Confira.` : t`${intro}Digite e toque em OK.`}</p>
      <CourtBoard
        venue={venue} label={title} className="game-board"
        sides={[0, 1].map(index => ({
          ...pieces[index],
          ...(index === side ? { tone: 'target' as const, badge: texts[index] || '?' } : { result: texts[index], onPick: () => setSide(other) }),
        })) as [CourtSide, CourtSide]}
      />
      <div className="mt-auto grid shrink-0 gap-2 pt-1">
        <MeasureKeypad digits={digits[side]} onChange={change} onEnter={enter} canEnter={!!texts[side]} isPaused={false} maxDigits={3} allowsZero />
        <Main onClick={enter} isDisabled={!texts[side]}>{!texts[side] ? t`Digite os ${noun}` : t`OK, ${isLast ? texts.join(' x ') : texts[side]}`}</Main>
        {extra && <Third onClick={extra.onClick}>{extra.label}</Third>}
      </div>
    </Screen>
  );
}
