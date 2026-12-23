import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MoreHorizontal, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { useBackButton } from '@/hooks/useBackButton';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { EventRegulation } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import {
  deleteRegulation, fetchRegulations, getShownRegulation, publishRegulation, refreshRegulations, unpublishRegulation,
} from './regulation/regulationApi';
import { RegulationForm } from './regulation/RegulationForm';

export const REGULATION_PARAM = 'regulamento';
const NEW_REGULATION = 'novo';

const useRegulations = (eventId: string) =>
  useQuery({ queryKey: ['regulations', eventId], queryFn: () => fetchRegulations(eventId) });

export function EventRegulationsSection({ eventId }: { eventId: string }) {
  const query = useRegulations(eventId);
  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar o regulamento">
      {regulations => <RegulationList eventId={eventId} regulations={regulations} />}
    </QuerySection>
  );
}

type Action = 'publish' | 'unpublish' | 'delete';

const formatDay = (timestamp: string) => new Date(timestamp).toLocaleDateString('pt-BR');

function RegulationList({ eventId, regulations }: { eventId: string; regulations: EventRegulation[] }) {
  const { open } = useUrlPanel(REGULATION_PARAM);
  const [asking, setAsking] = useState<{ action: Action; regulation: EventRegulation } | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  // O voltar do celular fecha o "Mais", em vez de sair da tela
  useBackButton(openMenuId ? 1 : 0, () => setOpenMenuId(null));
  const shown = getShownRegulation(regulations);
  const sorted = shown ? [shown, ...regulations.filter(({ id }) => id !== shown.id)] : regulations;

  const ACTIONS: Record<Action, { run: (id: string) => Promise<unknown>; done: string }> = {
    publish: { run: id => publishRegulation(eventId, id), done: 'Os atletas já podem ler o regulamento' },
    unpublish: { run: unpublishRegulation, done: 'Regulamento fora do ar' },
    delete: { run: deleteRegulation, done: 'Regulamento excluído' },
  };
  const change = useSaveMutation<{ action: Action; regulation: EventRegulation }>({
    save: ({ action, regulation }) => ACTIONS[action].run(regulation.id),
    getSuccessText: ({ action }) => ACTIONS[action].done,
    errorText: asking?.action === 'publish' ? 'O regulamento não foi trocado' : 'A mudança não foi feita',
    refresh: queryClient => refreshRegulations(queryClient, eventId),
  });

  if (regulations.length === 0) {
    return (
      <EmptyState
        title="Nenhum regulamento ainda"
        description="Enquanto isso, o atleta lê que ainda não há regulamento."
        action={<Button onClick={() => open(NEW_REGULATION)}><Plus />Colocar o regulamento</Button>}
      />
    );
  }

  const getQuestion = ({ action, regulation: { id, titulo } }: NonNullable<typeof asking>) => {
    const isShown = id === shown?.id;
    const next = sorted.slice(1).find(({ is_ativo }) => is_ativo);
    const whatAthletesSee = next
      ? <>O atleta passa a ver <strong>{next.titulo}</strong>.</>
      : 'O atleta passa a ler que ainda não há regulamento.';
    if (action === 'publish') {
      return {
        title: 'Trocar o regulamento?',
        description: <><strong>{titulo}</strong> passa a aparecer no lugar de <strong>{shown?.titulo}</strong>.</>,
        confirmLabel: 'Trocar',
      };
    }
    if (action === 'unpublish') {
      return {
        title: `Tirar ${titulo} do ar?`,
        description: isShown ? whatAthletesSee : 'Ele fica guardado, só a organização vê.',
        confirmLabel: 'Tirar do ar',
      };
    }
    return {
      title: `Excluir ${titulo}?`,
      description: <>{isShown && whatAthletesSee} Não dá para desfazer.</>,
      confirmLabel: 'Excluir regulamento',
    };
  };

  return (
    <div className="space-y-4">
      <PageActions>
        <Button size="lg" variant="outline" onClick={() => open(NEW_REGULATION)}><Plus />Novo regulamento</Button>
      </PageActions>
      <ul className="space-y-3">
        {sorted.map(regulation => {
          const isShown = regulation.id === shown?.id;
          const { id, titulo, versao, is_ativo, regulamento_link, regulamento_texto, atualizado_em, criado_em } = regulation;
          return (
            <li key={id} className="space-y-3 rounded-xl border bg-card p-4 md:flex md:items-center md:justify-between md:gap-6 md:space-y-0">
              <div className="min-w-0">
                <h3 className="break-words text-lg font-semibold">{titulo}</h3>
                <p className={cn('text-base font-medium', isShown ? 'text-primary' : is_ativo ? 'text-olimpics-orange-strong' : 'text-muted-foreground')}>
                  {isShown ? 'Aparece para os atletas' : is_ativo ? 'Ativo, mas o atleta só vê o mais novo' : 'Guardado'}
                </p>
                <p className="text-sm text-muted-foreground">
                  Versão {versao}, {[regulamento_link && 'link', regulamento_texto && 'texto'].filter(Boolean).join(' e ') || 'sem conteúdo'}
                  {(atualizado_em ?? criado_em) && `, mudado em ${formatDay(atualizado_em ?? criado_em)}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 md:shrink-0">
                {isShown && (
                  <Button asChild variant="outline" className="w-full sm:w-auto"><Link to="/regulamento">Ver como o atleta vê</Link></Button>
                )}
                <Button variant="outline" className="flex-1 sm:flex-none" aria-label={`Mudar ${titulo}`} onClick={() => open(id)}>Mudar</Button>
                <DropdownMenu open={openMenuId === id} onOpenChange={isOpen => setOpenMenuId(isOpen ? id : null)}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="flex-1 sm:flex-none" aria-label={`Mais opções de ${titulo}`}><MoreHorizontal />Mais</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {is_ativo ? (
                      <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setAsking({ action: 'unpublish', regulation })}>Tirar do ar</DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        className="min-h-11 text-base"
                        onSelect={() => shown ? setAsking({ action: 'publish', regulation }) : change.mutate({ action: 'publish', regulation })}
                      >
                        Publicar este
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem className="min-h-11 text-base text-destructive focus:text-destructive" onSelect={() => setAsking({ action: 'delete', regulation })}>
                      Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          );
        })}
      </ul>
      {asking && (
        <ConfirmDialog
          {...getQuestion(asking)}
          destructive={asking.action === 'delete'}
          isSaving={change.isPending}
          onConfirm={() => change.mutate(asking, { onSettled: () => setAsking(null) })}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}

/** As perguntas do regulamento, em tela própria */
export function RegulationEditor({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const { value: requestedId, close } = useUrlPanel(REGULATION_PARAM);
  const query = useRegulations(eventId);

  return (
    <div className="w-full max-w-[720px] rounded-xl border bg-card p-4 max-lg:mx-auto max-[359px]:px-2.5 md:p-6">
      <QuerySection query={query} errorMessage="Não foi possível carregar o regulamento">
        {regulations => {
          const regulation = regulations.find(({ id }) => id === requestedId) ?? null;
          const shown = getShownRegulation(regulations);
          if (!regulation && requestedId !== NEW_REGULATION) {
            return (
              <EmptyState
                title="Regulamento não encontrado"
                description="Ele pode ter sido excluído."
                action={<Button onClick={close}>Voltar para a lista</Button>}
              />
            );
          }
          return (
            <RegulationForm
              eventId={eventId}
              userId={user!.id}
              regulation={regulation}
              shownTitle={shown && shown.id !== regulation?.id ? shown.titulo : undefined}
              onLeave={close}
            />
          );
        }}
      </QuerySection>
    </div>
  );
}
