import type { ReactNode } from 'react';
import { AlertTriangle, CheckCheck, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SaveScoreParams, Score } from '@/lib/api/scores';
import { getShownValues } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ScoreDialog } from './ScoreDialog';
import { useScorePanel } from './useScorePanel';

interface ScoreCardProps {
  name: string;
  detail: string;
  /** Aparece no alto da ficha de nota: a bateria ou a modalidade */
  context: string;
  fields: CampoModelo[];
  mine?: Score;
  isChecked: boolean;
  others: Score[];
  placement?: number;
  warning?: string;
  canEdit: boolean;
  target: Omit<SaveScoreParams, 'values' | 'notes'>;
  /** Abre outra tela no lugar da ficha */
  onEdit?: () => void;
  children?: ReactNode;
}

const ScoreValues = ({ fields, score }: { fields: CampoModelo[]; score: Score }) => (
  <dl className="space-y-0.5">
    {getShownValues(fields, score.values).map(({ key, label, text }) => (
      <div key={key} className="flex flex-wrap justify-between gap-x-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="break-words font-semibold">{text}</dd>
      </div>
    ))}
    {score.notes && (
      <div className="break-words text-sm text-muted-foreground">
        <dt className="inline">Observação: </dt>
        <dd className="inline">{score.notes}</dd>
      </div>
    )}
  </dl>
);

export function ScoreCard({ name, detail, context, fields, mine, isChecked, others, placement, warning, canEdit, target, onEdit, children }: ScoreCardProps) {
  const panel = useScorePanel();
  const hasScore = !!mine || others.length > 0;

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-semibold">{name}</h3>
          {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
        </div>
        {placement ? (
          <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">{placement}º lugar</span>
        ) : !hasScore && (
          <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm">Sem nota</span>
        )}
      </div>

      {children}
      {mine && <ScoreValues fields={fields} score={mine} />}
      {isChecked && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-green-800">
          <CheckCheck className="h-4 w-4 shrink-0" />
          Conferido
        </p>
      )}
      {others.map(score => (
        <div key={score.id} className="rounded-lg bg-muted/60 p-3">
          <p className="mb-1 text-sm font-medium">Nota de outro juiz</p>
          <ScoreValues fields={fields} score={score} />
        </div>
      ))}
      {warning && (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {warning}
        </p>
      )}

      {canEdit && (
        <Button
          variant={mine ? 'outline' : 'default'}
          className="mt-auto w-full"
          aria-label={`${mine ? 'Editar a nota' : 'Dar nota'} de ${name}`}
          onClick={onEdit ?? (() => panel.open(target.target))}
        >
          {mine ? <Pencil className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
          {mine ? 'Editar nota' : 'Dar nota'}
        </Button>
      )}
      {canEdit && panel.isOpen(target.target) && (
        <ScoreDialog name={name} detail={context} fields={fields} score={mine} target={target} onClose={panel.close} />
      )}
    </li>
  );
}
