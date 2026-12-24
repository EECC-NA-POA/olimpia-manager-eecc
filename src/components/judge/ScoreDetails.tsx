import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Score } from '@/lib/api/scores';
import { getShownValues } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { t, tSaved } from '@/i18n/t';

export const ScoreValues = ({ fields, score }: { fields: CampoModelo[]; score: Score }) => (
  <dl className="space-y-1">
    {getShownValues(fields, score.values).map(({ key, label, text }) => (
      <div key={key} className="flex flex-wrap justify-between gap-x-3">
        <dt className="text-muted-foreground">{tSaved(label)}</dt>
        <dd className="break-words font-semibold">{tSaved(text)}</dd>
      </div>
    ))}
    {score.notes && (
      <div className="break-words text-sm text-muted-foreground">
        <dt className="inline">{t('Observação:')} </dt>
        <dd className="inline">{score.notes}</dd>
      </div>
    )}
  </dl>
);

interface ScoreDetailsProps {
  title: string;
  context: string;
  onClose: () => void;
  children: ReactNode;
}

/** Evento encerrado: a nota inteira, só para ler */
export const ScoreDetails = ({ title, context, onClose, children }: ScoreDetailsProps) => (
  <Dialog open inHistory onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle className="break-words text-xl leading-tight">{title}</DialogTitle>
        <DialogDescription className="break-words">{context}</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">{children}</div>
      <Button variant="outline" className="h-12 text-base" onClick={onClose}>{t('Fechar')}</Button>
    </DialogContent>
  </Dialog>
);
