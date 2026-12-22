import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getStateName } from '@/lib/brazilStates';
import type { PublicBranch } from '@/lib/publicEvents';
import { matchesSearch } from '@/lib/text';

interface BranchPickerProps {
  branches: PublicBranch[];
  chosen: PublicBranch | null;
  onChoose: (branchId: string | null) => void;
}

const ROW_CLASS = 'flex min-h-12 w-full items-center justify-between gap-3 border-b px-1 py-2 text-left text-base last:border-b-0 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** "Qual é a sua sede?": abre a lista de sedes, com busca, separada por estado */
export function BranchPicker({ branches, chosen, onChoose }: BranchPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const found = branches.filter(({ nome, cidade, estado }) => matchesSearch([nome, cidade, estado, getStateName(estado)].join(' '), search));
  const states = [...new Set(found.map(({ estado }) => getStateName(estado)))].sort((a, b) => a.localeCompare(b));

  const setOpen = (open: boolean) => {
    setIsOpen(open);
    setSearch('');
  };

  const choose = (branchId: string | null) => {
    onChoose(branchId);
    setOpen(false);
  };

  return (
    <>
      <p id="sua-sede" className="mb-2 text-base font-semibold text-white">Qual é a sua sede?</p>
      <button
        type="button"
        aria-describedby="sua-sede"
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md bg-white px-4 py-2 text-left text-lg font-medium text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-olimpics-orange-primary"
      >
        <span className="min-w-0 break-words">{chosen ? chosen.nome : 'Escolher sede'}</span>
        {chosen
          ? <span className="shrink-0 text-base font-semibold text-primary">Trocar</span>
          : <ChevronDown className="h-5 w-5 shrink-0 text-primary" />}
      </button>

      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="flex h-[90dvh] max-w-md flex-col gap-4 overflow-hidden p-5">
          <DialogHeader className="text-left max-sm:pl-0">
            <DialogTitle className="text-xl">Qual é a sua sede?</DialogTitle>
            <DialogDescription>É a sede da Nova Acrópole que você frequenta.</DialogDescription>
          </DialogHeader>
          <SearchInput value={search} onChange={setSearch} label="Buscar por sede ou cidade" />
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {!search && (
              <button type="button" className={ROW_CLASS} onClick={() => choose(null)}>
                <span className="font-semibold">Todas as sedes</span>
                {!chosen && <Check className="h-5 w-5 shrink-0 text-primary" />}
              </button>
            )}
            {states.map(state => (
              <section key={state}>
                <h3 className="sticky top-0 bg-background pb-1 pt-4 text-sm font-semibold text-muted-foreground">{state || 'Outras'}</h3>
                {found.filter(({ estado }) => getStateName(estado) === state).map(branch => (
                  <button key={branch.id} type="button" className={ROW_CLASS} onClick={() => choose(branch.id)}>
                    <span className="min-w-0 break-words">
                      <span className="block font-medium">{branch.nome}</span>
                      {branch.cidade && branch.cidade !== branch.nome && <span className="block text-sm text-muted-foreground">{branch.cidade}</span>}
                    </span>
                    {chosen?.id === branch.id && <Check className="h-5 w-5 shrink-0 text-primary" />}
                  </button>
                ))}
              </section>
            ))}
            {found.length === 0 && (
              <div className="space-y-4 py-8 text-center">
                <p>Nenhuma sede com esse nome. Tente pela cidade.</p>
                <Button variant="outline" onClick={() => setSearch('')}>Limpar busca</Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
