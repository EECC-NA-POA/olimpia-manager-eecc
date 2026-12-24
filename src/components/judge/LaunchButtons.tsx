import { ClipboardPen, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/t';

interface LaunchButtonsProps {
  live?: string;
  onLive: () => void;
  onPaper: () => void;
}

const SIZE = 'h-auto min-h-14 whitespace-normal px-3 text-base';

/** As duas entradas para lançar, iguais em toda modalidade */
export const LaunchButtons = ({ live = t('Lançar na hora da prova'), onLive, onPaper }: LaunchButtonsProps) => (
  <div className="grid gap-2 sm:grid-cols-2">
    <Button className={SIZE} onClick={onLive}>
      <PlayCircle aria-hidden className="mr-1 !size-5" />
      {live}
    </Button>
    <Button variant="outline" className={SIZE} onClick={onPaper}>
      <ClipboardPen aria-hidden className="mr-1 !size-5" />
      {t('Passar do papel')}
    </Button>
  </div>
);
