import { Check, Loader2 } from 'lucide-react';
import type { PlanStatus } from '@/hooks/usePlanEditor';
import { t } from '@/i18n/t';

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
    // Dupla e equipe têm nome comprido: a pergunta diminui e cabe inteira na mesma altura
    const isLong = question[1].length > 18;
    return (
      <div className="board-ask is-hand">
        <p className={`min-w-0 flex-1 font-display font-bold ${isLong ? '-mb-1 line-clamp-3 pb-1 text-[19px] leading-[19px]' : 'text-[26px] leading-[25px]'}`} aria-live="polite">
          {/* A folga embaixo é para o corte não comer a perna do "g" e do "j" */}
          {isLong ? question.join(' ') : question.map(line => <span key={line} className="-mb-1 block truncate pb-1">{line}</span>)}
        </p>
        <button type="button" className="board-chip" onClick={onCancel}>{t('Desistir')}</button>
      </div>
    );
  }
  if (status === 'failed') {
    // Com os dois botões, só o texto curto cabe na altura fixa
    return (
      <div className="board-ask">
        <p className="min-w-0 flex-1 text-sm font-medium leading-5 text-destructive" role="alert">{onUndo ? t('Ainda não foi salva.') : t('A mudança ainda não foi salva. Ela continua aqui na tela.')}</p>
        {onUndo && <button type="button" className="board-chip" onClick={onUndo}>{t('Desfazer')}</button>}
        <button type="button" className="board-chip" onClick={onRetry}>{onUndo ? t('Salvar') : t('Tentar de novo')}</button>
      </div>
    );
  }
  return (
    <div className="board-ask">
      <div className="min-w-0 flex-1 text-sm leading-[18px]" aria-live="polite">
        <p className="line-clamp-2">{text}</p>
        {status === 'saving' && <p className="flex items-center gap-1 text-gray-600"><Loader2 className="h-3.5 w-3.5 animate-spin" />{t('Salvando')}</p>}
        {status === 'saved' && <p className="flex items-center gap-1 font-medium text-primary"><Check className="h-3.5 w-3.5" strokeWidth={3} />{t('Salvo')}</p>}
      </div>
      {onUndo && <button type="button" className="board-chip" onClick={onUndo}>{t('Desfazer')}</button>}
    </div>
  );
}
