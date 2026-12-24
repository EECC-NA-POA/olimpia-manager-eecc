import { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { DIALOG_TITLE } from '@/components/athlete-dashboard/components/Section';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { getStateName } from '@/lib/brazilStates';
import type { PublicBranch } from '@/lib/publicEvents';
import { supabase } from '@/lib/supabase';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface WelcomePolicyBranchModalProps {
  onSignOut: () => void;
  onComplete: () => void;
}

/** Sede de fora do Brasil leva o país no título do grupo */
const getRegion = ({ estado, pais }: PublicBranch) =>
  [getStateName(estado), pais !== 'Brasil' && pais].filter(Boolean).join(', ') || t('Outras');

/** No primeiro acesso, a pessoa diz de que sede é. Só a organização muda depois. */
export const WelcomePolicyBranchModal = ({ onSignOut, onComplete }: WelcomePolicyBranchModalProps) => {
  const { user } = useAuth();
  const { data: branches, isError, refetch } = usePublicBranches();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<PublicBranch | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async ({ id }: PublicBranch) => {
    setIsSaving(true);
    const { data: saved, error } = await supabase.from('usuarios').update({ filial_id: id }).eq('id', user!.id).select('id');
    setIsSaving(false);
    if (error || !saved.length) {
      console.error('Erro ao salvar a sede:', error);
      toast.error(t('Não foi possível salvar a sede. Confira a internet e tente de novo.'));
      return;
    }
    toast.success(t('Sede salva.'));
    onComplete();
  };

  const found = (branches ?? []).filter(branch => matchesSearch(`${branch.nome} ${branch.cidade} ${branch.estado} ${getRegion(branch)}`, search));
  const regions = [...new Set(found.map(getRegion))].sort((a, b) => a.localeCompare(b));

  const renderBranches = () => {
    if (!branches) return isError ? <ErrorState compact message={t('Não foi possível carregar as sedes')} onRetry={() => refetch()} /> : <LoadingState />;
    if (found.length === 0) {
      return (
        <div className="space-y-4 py-8 text-center text-base">
          <p>{t('Nenhuma sede com esse nome. Tente pela cidade.')}</p>
          <Button variant="outline" onClick={() => setSearch('')}>{t('Limpar busca')}</Button>
        </div>
      );
    }
    return regions.map(region => (
      <section key={region}>
        <h3 className="sticky top-0 bg-background pb-1 pt-3 text-sm font-semibold text-muted-foreground">{region}</h3>
        {found.filter(branch => getRegion(branch) === region).map(branch => (
          <button
            key={branch.id}
            type="button"
            aria-pressed={chosen?.id === branch.id}
            onClick={() => setChosen(branch)}
            className={cn(
              'flex min-h-14 w-full items-center justify-between gap-3 border-b px-2 py-2 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              chosen?.id === branch.id ? 'bg-primary/10' : 'hover:bg-accent/50'
            )}
          >
            <span className="min-w-0 break-words">
              <span className="block font-medium">{branch.nome}</span>
              {branch.cidade && branch.cidade !== branch.nome && <span className="block text-sm text-muted-foreground">{branch.cidade}</span>}
            </span>
            {chosen?.id === branch.id && <Check className="h-5 w-5 shrink-0 text-primary" />}
          </button>
        ))}
      </section>
    ));
  };

  return (
    // AlertDialog: tocar fora não fecha. Antes, um toque sem querer saía da conta.
    <AlertDialog open>
      <AlertDialogContent
        className={cn('flex max-w-md flex-col gap-4 outline-none sm:h-[85%]', FULL_SCREEN_ON_PHONE)}
        onOpenAutoFocus={event => (event.currentTarget as HTMLElement).focus()}
      >
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className={DIALOG_TITLE}>{t('Qual é a sua sede?')}</AlertDialogTitle>
          <AlertDialogDescription className="text-base text-foreground">
            {t('É a sede da Nova Acrópole que você frequenta. Os eventos dela aparecem para você.')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <SearchInput value={search} onChange={setSearch} label={t('Buscar por sede ou cidade')} />
        <div className="min-h-0 flex-1 overflow-y-auto">{renderBranches()}</div>
        <div className="space-y-2">
          <Button className="h-auto min-h-12 w-full whitespace-normal text-base" disabled={!chosen || isSaving} onClick={() => chosen && save(chosen)}>
            {isSaving ? t('Salvando...') : chosen ? t`Confirmar: ${chosen.nome}` : t('Escolha a sua sede')}
          </Button>
          <p className="text-center text-sm text-muted-foreground">{t('Depois, só a organização muda a sede.')}</p>
          <Button variant="ghost" className="h-12 w-full text-base" disabled={isSaving} onClick={onSignOut}>{t('Sair da conta')}</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};
