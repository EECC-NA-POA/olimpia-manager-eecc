import { Check, Loader2 } from 'lucide-react';
import type { PlanStatus } from '@/hooks/usePlanEditor';
import { cn } from '@/lib/utils';

interface PlanAskProps {
  /** Em duas linhas: "Para onde vai" e "Ana Beatriz?" */
  question: [string, string] | null;
  /** O que fazer, ou o que mudou por último */
  text?: string;
  status: PlanStatus;
  onRetry: () => void;
  onCancel: () => void;
  onUndo?: () => void;
}

/** A faixa que conduz a montagem. Altura fixa: o desenho embaixo não pode andar enquanto a pessoa toca nele. */
export function PlanAsk({ question, text, status, onRetry, onCancel, onUndo }: PlanAskProps) {
  if (question) {
    return (
      <div className="board-ask is-hand">
        {/* O fim do nome da equipe é o que diz se é a A ou a B: o comprido fica menor e em duas linhas, e não cortado */}
        <p
          className={cn('min-w-0 flex-1 text-balance font-display text-[26px] font-bold leading-[25px]', question.some(line => line.length > 18) && 'text-[19px] leading-[19px]')}
          aria-live="polite"
        >
          {question.map(line => <span key={line} className="line-clamp-2">{line}</span>)}
        </p>
        <button type="button" className="board-chip" onClick={onCancel}>Desistir</button>
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="board-ask">
        <p className="min-w-0 flex-1 text-sm font-medium leading-5 text-destructive" role="alert">A mudança ainda não foi salva. Ela continua aqui na tela.</p>
        <button type="button" className="board-chip" onClick={onRetry}>Tentar de novo</button>
      </div>
    );
  }
  return (
    <div className="board-ask">
      <div className="min-w-0 flex-1 text-sm leading-[18px]" aria-live="polite">
        <p className="line-clamp-2">{text}</p>
        {status === 'saving' && <p className="flex items-center gap-1 text-gray-600"><Loader2 className="h-3.5 w-3.5 animate-spin" />Salvando</p>}
        {status === 'saved' && <p className="flex items-center gap-1 font-medium text-primary"><Check className="h-3.5 w-3.5" strokeWidth={3} />Salvo</p>}
      </div>
      {onUndo && <button type="button" className="board-chip" onClick={onUndo}>Desfazer</button>}
    </div>
  );
}
