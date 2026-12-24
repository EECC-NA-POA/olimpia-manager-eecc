import { useState } from 'react';
import { Check } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { getStateName } from '@/lib/brazilStates';
import type { ChosenBranch, PublicBranch } from '@/lib/publicEvents';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface BranchPickerProps {
  isOpen: boolean;
  chosen: ChosenBranch | null;
  /** A sede é de outra pessoa, e não de quem está escolhendo */
  isForOther?: boolean;
  /** Eventos com inscrição aberta em cada sede. Sem ela quando não dá para saber. */
  countOpenEvents?: (branchId: string) => number;
  onChoose: (branch: PublicBranch | null) => void;
  onClose: () => void;
  /** Para onde vai o foco depois de fechar */
  onClosed: () => void;
}

const ROW_CLASS = 'flex min-h-12 w-full items-center justify-between gap-3 border-b px-1 py-2 text-left text-base last:border-b-0 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** "Qual é a sua sede?": a lista de sedes, com busca, separada por estado */
export function BranchPicker({ isOpen, chosen, isForOther, countOpenEvents, onChoose, onClose, onClosed }: BranchPickerProps) {
  const [search, setSearch] = useState('');
  const { data: branches = [], isLoading, isLoadingError, refetch } = usePublicBranches();

  const found = branches.filter(({ nome, cidade, estado }) => matchesSearch([nome, cidade, estado, getStateName(estado)].join(' '), search));
  // Sem estado (sede de fora do Brasil) vai para o fim, em "Outras"
  const states = [...new Set(found.map(({ estado }) => getStateName(estado)))].sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b));

  const renderBranch = (branch: PublicBranch) => {
    const count = countOpenEvents?.(branch.id) ?? 0;
    return (
      <button key={branch.id} type="button" className={ROW_CLASS} onClick={() => onChoose(branch)}>
        <span className="min-w-0 break-words">
          <span className="block font-medium">{branch.nome}</span>
          {branch.cidade && branch.cidade !== branch.nome && <span className="block text-sm text-muted-foreground">{branch.cidade}</span>}
        </span>
        {count > 0 && <span className="ml-auto shrink-0 text-sm font-semibold text-primary">{count === 1 ? t('1 evento aberto') : t`${count} eventos abertos`}</span>}
        {chosen?.id === branch.id && <Check className="h-5 w-5 shrink-0 text-primary" aria-label={t('Escolhida')} />}
      </button>
    );
  };

  const renderList = () => {
    if (isLoading) {
      return (
        <div role="status" className="space-y-3 pt-2">
          <p>{t('Carregando as sedes')}</p>
          {[1, 2, 3, 4].map(row => <Skeleton key={row} className="h-11" />)}
        </div>
      );
    }
    // Sem permissão de leitura, o servidor devolve lista vazia, sem erro
    if (isLoadingError || branches.length === 0) {
      return (
        <div role="alert" className="space-y-4 py-6">
          <p className="text-lg">{t('Não conseguimos carregar as sedes.')}</p>
          <Button size="lg" className="w-full text-base" onClick={() => refetch()}>{t('Tentar novamente')}</Button>
        </div>
      );
    }
    return (
      <>
        <SearchInput value={search} onChange={setSearch} label={t('Sede ou cidade')} />
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {chosen && !search && (
            <button type="button" className={cn(ROW_CLASS, 'font-semibold text-primary')} onClick={() => onChoose(null)}>{t('Ver eventos de todas as sedes')}</button>
          )}
          {states.map(state => (
            <section key={state}>
              <h3 className="sticky top-0 bg-background px-1 pb-1 pt-4 text-sm font-semibold text-muted-foreground">{state || t('Outras')}</h3>
              {found.filter(({ estado }) => getStateName(estado) === state).map(renderBranch)}
            </section>
          ))}
          {found.length === 0 && (
            <div className="space-y-4 py-8 text-center">
              <p>{t('Nenhuma sede com esse nome. Tente pela cidade.')}</p>
              <Button variant="outline" onClick={() => setSearch('')}>{t('Limpar busca')}</Button>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="flex h-[90%] max-w-md flex-col gap-4 overflow-hidden p-5"
        onOpenAutoFocus={event => {
          // No celular o foco na busca abriria o teclado em cima da lista
          if (!window.matchMedia('(pointer: coarse)').matches) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          setSearch('');
          onClosed();
        }}
      >
        <DialogHeader className="text-left max-sm:pl-0">
          <DialogTitle className="text-xl">{isForOther ? t('Qual é a sede da pessoa?') : t('Qual é a sua sede?')}</DialogTitle>
          <DialogDescription className="text-base">
            {isForOther
              ? t('É a sede da Nova Acrópole que ela frequenta.')
              : t('É a sede da Nova Acrópole que você frequenta. Na dúvida, pergunte a quem convidou você.')}
          </DialogDescription>
        </DialogHeader>
        {renderList()}
      </DialogContent>
    </Dialog>
  );
}
