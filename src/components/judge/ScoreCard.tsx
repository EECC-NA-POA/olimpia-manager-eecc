import { type ReactNode, useState } from 'react';
import { AlertTriangle, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SaveScoreParams, Score } from '@/lib/api/scores';
import { formatSaved } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ScoreDialog } from './ScoreDialog';

interface ScoreCardProps {
  name: string;
  detail: string;
  /** Aparece no alto da ficha de nota: a bateria ou a modalidade */
  context: string;
  fields: CampoModelo[];
  mine?: Score;
  others: Score[];
  placement?: number;
  warning?: string;
  canEdit: boolean;
  target: Omit<SaveScoreParams, 'values' | 'notes'>;
  children?: ReactNode;
}

const ScoreValues = ({ fields, score }: { fields: CampoModelo[]; score: Score }) => (
  <dl className="space-y-0.5">
    {fields.filter(({ chave_campo: key }) => score.values[key]).map(field => (
      <div key={field.id} className="flex flex-wrap justify-between gap-x-3">
        <dt className="text-muted-foreground">{field.rotulo_campo}</dt>
        <dd className="break-words font-semibold">{formatSaved(field, score.values[field.chave_campo].text)}</dd>
      </div>
    ))}
    {score.notes && <p className="break-words text-sm text-muted-foreground">Observação: {score.notes}</p>}
  </dl>
);

export function ScoreCard({ name, detail, context, fields, mine, others, placement, warning, canEdit, target, children }: ScoreCardProps) {
  const [isEditing, setIsEditing] = useState(false);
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
          onClick={() => setIsEditing(true)}
        >
          {mine ? <Pencil className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
          {mine ? 'Editar nota' : 'Dar nota'}
        </Button>
      )}
      {isEditing && (
        <ScoreDialog name={name} detail={context} fields={fields} score={mine} target={target} onClose={() => setIsEditing(false)} />
      )}
    </li>
  );
}
