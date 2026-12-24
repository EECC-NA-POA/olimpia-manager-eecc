import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useClosingTap, useSingleTap } from '@/hooks/useSingleTap';
import type { ReviewStatus } from './useReviewEnrollments';
import { t } from '@/i18n/t';

interface ReviewButtonsProps {
  /** O que está sendo aprovado, para o leitor de tela */
  name: string;
  /** Os dois botões valem para todas as inscrições da pessoa, e vão em texto */
  count?: number;
  isSaving: boolean;
  onReview: (status: ReviewStatus) => void;
}

export function ReviewButtons({ name, count, isSaving, onReview }: ReviewButtonsProps) {
  const tapOnce = useSingleTap();
  // Aprovada, a linha sai e a de baixo sobe: o segundo toque aprovaria a inscrição seguinte
  useClosingTap();

  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:justify-end">
      <Button
        variant={count ? 'link' : 'outline'}
        className="px-3 text-red-700 hover:text-red-700"
        disabled={isSaving}
        aria-label={t`Reprovar ${name}`}
        onClick={() => tapOnce(() => onReview('rejeitado'))}
      >
        {count ? t`Reprovar as ${count}` : t('Reprovar')}
      </Button>
      <Button
        variant={count ? 'link' : 'default'}
        className="px-3"
        disabled={isSaving}
        aria-label={t`Aprovar ${name}`}
        onClick={() => tapOnce(() => onReview('confirmado'))}
      >
        {isSaving && <Loader2 className="animate-spin" />}
        {count ? t`Aprovar as ${count}` : t('Aprovar')}
      </Button>
    </div>
  );
}
