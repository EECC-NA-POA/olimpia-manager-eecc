import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { Representation } from '@/lib/api/attendance';
import { cn } from '@/lib/utils';
import { getRepresentationLabel } from '@/components/attendance/representation';

export function MonitorModalities({ eventId, mine }: { eventId: string; mine: Representation[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (mine.length === 0) {
    return <EmptyState title="Você não é monitor de nenhuma modalidade" description="A organização ou a delegação escolhe quem é monitor em Representantes." />;
  }
  return (
    <ul className="space-y-3">
      {mine.map(representation => {
        const isOpen = openId === representation.id;
        return (
          <li key={representation.id} className="rounded-xl border bg-card">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : representation.id)}
              className="flex w-full items-center gap-3 rounded-xl p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{getRepresentationLabel(representation)}</span>
                <span className="block break-words text-sm text-muted-foreground">{representation.branchName}</span>
                <span className="block text-sm font-medium text-primary">{isOpen ? 'Esconder atletas' : 'Ver atletas'}</span>
              </span>
              <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && <Athletes eventId={eventId} modalityId={representation.modalityId} />}
          </li>
        );
      })}
    </ul>
  );
}

function Athletes({ eventId, modalityId }: { eventId: string; modalityId: number }) {
  const athletes = useNumberedAthletes(eventId, modalityId);
  return (
    <div className="border-t p-4">
      <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
        {data => data.length === 0 ? <p className="text-muted-foreground">Ninguém confirmado ainda.</p> : (
          <>
            <p className="mb-2 text-sm text-muted-foreground">{data.length === 1 ? '1 atleta confirmado' : `${data.length} atletas confirmados`}</p>
            <ul className="divide-y">
              {data.map(({ id, name, number, branchName }) => (
                <li key={id} className="py-2">
                  <p className="break-words font-medium">{name}</p>
                  <p className="text-sm text-muted-foreground">{[number && `Nº ${number}`, branchName].filter(Boolean).join(', ')}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </QuerySection>
    </div>
  );
}
