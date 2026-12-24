import { CheckCheck, Clock } from 'lucide-react';
import { t } from '@/i18n/t';

/** O juiz já conferiu ou ainda pode mudar. Com o evento encerrado, só o que é oficial é dito. */
export function ResultStatus({ isConfirmed, isFinished }: { isConfirmed: boolean; isFinished: boolean }) {
  if (isConfirmed) {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800">
        <CheckCheck className="h-4 w-4 shrink-0" />
        {t('Oficial')}
      </p>
    );
  }
  return !isFinished && (
    <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
      <Clock className="h-4 w-4 shrink-0" />
      {t('Falta conferir, pode mudar')}
    </p>
  );
}
