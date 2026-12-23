import { ArrowLeftRight } from 'lucide-react';
import { canMove, type Runner } from '@/lib/heats';
import { formatSaved, getTimeField, SITUATION_KEY } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { HeatPerson } from './heatText';

interface RunnerListProps {
  fields: CampoModelo[];
  runners: Runner[];
  /** Zero em prova sem raias */
  lanes: number;
  byId: Map<string, HeatPerson>;
  onPick: (runner: Runner) => void;
}

/** O tempo, ou por que não houve */
export function getResultText(fields: CampoModelo[], { score }: Runner) {
  const field = getTimeField(fields);
  const situation = score?.values[SITUATION_KEY]?.text;
  const saved = field && score?.values[field.chave_campo];
  return situation ?? (saved ? formatSaved(field, saved.text) : null);
}

/** Uma linha por raia, com as vazias. Quem já correu não muda mais de lugar. */
export function RunnerList({ fields, runners, lanes, byId, onPick }: RunnerListProps) {
  const lastLane = Math.max(lanes, ...runners.map(({ lane }) => lane ?? 0));
  const rows: { lane: number | null; runner?: Runner }[] = lanes > 0
    ? [
      ...Array.from({ length: lastLane }, (_, index) => ({ lane: index + 1, runner: runners.find(({ lane }) => lane === index + 1) })),
      ...runners.filter(({ lane }) => lane === null).map(runner => ({ lane: null, runner })),
    ]
    : runners.map(runner => ({ lane: null, runner }));

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {rows.map(({ lane, runner }) => {
        const person = runner && byId.get(runner.id);
        const content = (
          <>
            {lanes > 0 && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold" aria-label={lane ? `Raia ${lane}` : 'Sem raia'}>
                {lane ?? '?'}
              </span>
            )}
            {runner ? (
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{person?.name ?? 'Nome não carregado'}</span>
                <span className="block break-words text-sm text-gray-700">{[person?.number && `Nº ${person.number}`, person?.detail].filter(Boolean).join(', ')}</span>
              </span>
            ) : <span className="flex-1 text-gray-600">Livre</span>}
            {runner?.score && <strong className="shrink-0 text-right">{getResultText(fields, runner) ?? 'Com nota'}</strong>}
          </>
        );
        const className = 'flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left';
        return (
          <li key={runner?.id ?? `livre-${lane}`}>
            {runner && canMove(runner) ? (
              <button type="button" className={`${className} hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`} onClick={() => onPick(runner)}>
                {content}
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" aria-label="Mudar de lugar" />
              </button>
            ) : <div className={className}>{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}
