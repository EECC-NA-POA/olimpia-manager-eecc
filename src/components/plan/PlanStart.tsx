import { Hand, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { countEntrants } from '@/lib/planText';
import type { PlanBoard } from './board';
import { t } from '@/i18n/t';

interface PlanStartProps {
  board: PlanBoard;
  count: number;
  isTeam: boolean;
  size: number;
  onResize: (size: number) => void;
  onDraw: () => void;
  onManual: () => void;
}

/** Antes de montar: o desenho vazio, quantos cabem e um toque para sortear */
export function PlanStart({ board, count, isTeam, size, onResize, onDraw, onManual }: PlanStartProps) {
  const { Preview, words, getStartText } = board;
  const { question } = board.size;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      {/* Altura fixa só para os botões de mais e menos não mudarem de lugar */}
      <div className={question ? 'flex h-60 flex-col justify-center' : undefined}><Preview size={size} /></div>
      {question && (
        <Stepper label={question.title} unit={question.unit} min={question.min} max={question.max} step={question.step} format={question.format} value={size} onChange={onResize} />
      )}
      <p className="text-center text-lg leading-6" aria-live="polite">
        <strong className="block font-display text-2xl">{countEntrants(count, isTeam)}</strong>
        {getStartText(count, size)}
      </p>
      <div className="grid gap-2">
        <Button size="lg" className="h-auto min-h-14 whitespace-normal px-4 text-base" onClick={onDraw}>
          <Shuffle className="mr-2 h-5 w-5 shrink-0" />
          {words.draw}
        </Button>
        <Button size="lg" variant="outline" className="h-auto min-h-14 whitespace-normal px-4 text-base" onClick={onManual}>
          <Hand className="mr-2 h-5 w-5 shrink-0" />
          {t('Colocar eu mesmo')}
        </Button>
      </div>
    </div>
  );
}
