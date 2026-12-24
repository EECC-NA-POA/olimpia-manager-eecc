import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

export interface ReviewItem {
  label: string;
  value: ReactNode;
  /** Passo em que o dado é preenchido */
  step: number;
}

interface AnswerReviewProps {
  items: ReviewItem[];
  disabled?: boolean;
  actionLabel?: string;
  onCorrect: (step: number) => void;
}

export const formatReviewDate = (date: Date | undefined) =>
  date && !isNaN(date.getTime()) ? showDate(date, 'dd/MM/yyyy') : '';

/** Tudo o que foi respondido, com um atalho para corrigir cada resposta */
export const AnswerReview = ({ items, disabled, actionLabel = t('Corrigir'), onCorrect }: AnswerReviewProps) => (
  <dl className="divide-y rounded-lg border">
    {items.map(({ label, value, step }) => (
      <div key={label} className="flex items-center justify-between gap-3 py-1.5 pl-3 pr-1">
        <div className="min-w-0">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="whitespace-pre-line break-words font-medium text-foreground">{value || t('Não informado')}</dd>
        </div>
        <dd className="shrink-0">
          <Button
            type="button"
            variant="ghost"
            className="px-3 text-primary underline"
            disabled={disabled}
            aria-label={`${actionLabel} ${label.toLowerCase()}`}
            onClick={() => onCorrect(step)}
          >
            {actionLabel}
          </Button>
        </dd>
      </div>
    ))}
  </dl>
);
