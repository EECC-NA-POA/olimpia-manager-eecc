import { useEffect, useRef, useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { ChevronDown } from 'lucide-react';
import { BranchPicker } from '@/components/public-events/BranchPicker';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useChosenBranch } from '@/hooks/useChosenBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import type { ChosenBranch } from '@/lib/publicEvents';

interface LocationSelectorProps {
  form: UseFormReturn<any>;
  disabled?: boolean;
  /** Começa com a sede que a pessoa escolheu na página inicial */
  startsWithRemembered?: boolean;
}

/** A sede, numa linha que abre a lista com busca. O país e o estado vêm da própria sede. */
export const LocationSelector = ({ form, disabled, startsWithRemembered }: LocationSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const { data: branches = [] } = usePublicBranches();
  const { branch: remembered } = useChosenBranch(branches);
  const chosen = branches.find(({ id }) => id === form.watch('branchId'));

  const choose = ({ id, estado, pais }: ChosenBranch) => {
    form.setValue('country', pais || 'Brasil');
    form.setValue('state', estado ?? '');
    form.setValue('branchId', id, { shouldDirty: true });
    form.clearErrors(['state', 'branchId']);
  };

  useEffect(() => {
    if (startsWithRemembered && remembered && !form.getValues('branchId')) choose(remembered);
    // Só quando a lista chega: depois disso vale o que a pessoa tocar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remembered?.id]);

  // O "voltar" do celular troca a pergunta por trás da lista: sem isto, ela continuaria aberta na frente
  useEffect(() => {
    const close = () => setIsOpen(false);
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);

  return (
    <FormField
      control={form.control}
      name="branchId"
      render={() => (
        <FormItem>
          <FormLabel>Sede</FormLabel>
          <FormControl>
            <button
              ref={openerRef}
              type="button"
              disabled={disabled}
              onClick={() => setIsOpen(true)}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md border border-input bg-background px-4 py-2 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
            >
              <span className="min-w-0 break-words font-medium">{chosen ? chosen.nome : 'Escolher a sede'}</span>
              {chosen
                ? <span className="shrink-0 font-semibold text-primary">Trocar</span>
                : <ChevronDown className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
            </button>
          </FormControl>
          <FormMessage />
          {/* Sem `chosen`: ele traz junto "Ver eventos de todas as sedes", que aqui não faz sentido */}
          <BranchPicker
            isOpen={isOpen}
            chosen={null}
            onChoose={branch => { if (branch) choose(branch); setIsOpen(false); }}
            onClose={() => setIsOpen(false)}
            onClosed={() => openerRef.current?.focus()}
          />
        </FormItem>
      )}
    />
  );
};
