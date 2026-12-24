import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { t } from '@/i18n/t';

interface PagerProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export function Pager({ page, totalPages, onChange }: PagerProps) {
  if (totalPages <= 1) return null;

  // A lista volta ao começo: o segundo toque abriria a pessoa que apareceu ali
  const goTo = (target: number) => {
    ignoreSecondTap();
    onChange(target);
  };

  return (
    <nav aria-label={t('Páginas')} data-repeatable className="flex flex-wrap items-center justify-between gap-2 pt-2 md:justify-center md:gap-4">
      <Button variant="outline" disabled={page === 1} onClick={() => goTo(page - 1)}>
        <ChevronLeft className="mr-1 h-4 w-4" />
        {t('Anterior')}
      </Button>
      <span aria-live="polite" className="text-center text-sm text-muted-foreground">
        <span className="sr-only">{t('Página')} </span>{t`${page} de ${totalPages}`}
      </span>
      <Button variant="outline" disabled={page === totalPages} onClick={() => goTo(page + 1)}>
        {t('Próxima')}
        <ChevronRight className="ml-1 h-4 w-4" />
      </Button>
    </nav>
  );
}
