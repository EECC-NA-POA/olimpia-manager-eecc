import { useState } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useConfirmedAthletes } from '@/hooks/useModalityEnrollments';
import { useAddRepresentative } from '@/hooks/useModalityRepresentatives';
import { matchesSearch } from '@/lib/text';
import { QuerySection } from '../components/QuerySection';
import { SearchInput } from '../components/SearchInput';

interface ChooseRepresentativeDialogProps {
  eventId: string;
  branch: BranchOption;
  modality: EventModality;
  /** Quem já representa a modalidade */
  currentIds: string[];
  onClose: () => void;
}

/** Tocar no nome já escolhe */
export function ChooseRepresentativeDialog({ eventId, branch, modality, currentIds, onClose }: ChooseRepresentativeDialogProps) {
  const [search, setSearch] = useState('');
  const athletes = useConfirmedAthletes(eventId, modality.id, [branch.id]);
  const add = useAddRepresentative(branch.id);

  return (
    <Dialog open onOpenChange={open => { if (!open && !add.isPending) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Quem vai representar?</DialogTitle>
          <DialogDescription>{getModalityLabel(modality)}, {branch.nome}. Toque no nome para escolher.</DialogDescription>
        </DialogHeader>

        <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
          {data => {
            const candidates = data.filter(({ id }) => !currentIds.includes(id));
            if (candidates.length === 0) {
              return (
                <p className="py-6 text-center text-muted-foreground">
                  {data.length === 0
                    ? 'Ninguém desta sede tem inscrição confirmada nesta modalidade.'
                    : 'Todos os confirmados desta sede já são representantes.'}
                </p>
              );
            }
            const found = candidates.filter(({ name }) => matchesSearch(name, search));
            return (
              <div className="space-y-3">
                {candidates.length > 8 && <SearchInput value={search} onChange={setSearch} />}
                {found.length === 0 && <p className="py-6 text-center text-muted-foreground">Ninguém encontrado com este nome.</p>}
                <ul className="space-y-2">
                  {found.map(({ id, name }) => (
                    <li key={id}>
                      <button
                        type="button"
                        disabled={add.isPending}
                        onClick={() => add.mutate({ modalityId: modality.id, athleteId: id, name }, { onSuccess: onClose })}
                        className="flex min-h-[var(--tap-field)] w-full items-center justify-between gap-3 rounded-lg border p-3 text-left hover:bg-muted/50 disabled:opacity-60"
                      >
                        <span className="min-w-0 break-words font-medium">{name}</span>
                        {add.isPending && add.variables?.athleteId === id
                          ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                          : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          }}
        </QuerySection>
      </DialogContent>
    </Dialog>
  );
}
