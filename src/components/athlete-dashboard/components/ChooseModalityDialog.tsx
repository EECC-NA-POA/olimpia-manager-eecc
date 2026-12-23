import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useModalityMutations } from '@/hooks/useModalityMutations';
import { hasVacancy } from '@/lib/modalityEligibility';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { AvailableModality, useAvailableModalities } from '../hooks/useAvailableModalities';
import { type ModalityScheduleItem, describeSchedules, getSchedulesForModality } from '../hooks/useModalitySchedules';
import { CARD, DIALOG_TITLE, Fold } from './Section';

/** Com poucas modalidades, a busca só ocupa espaço no celular */
const SEARCH_THRESHOLD = 6;

/** Só o que muda a escolha: ", em equipe", ", feminino". Individual e misto são o comum. */
const describeVariant = (modality: AvailableModality) => {
  const category = modality.categoria?.toLowerCase();
  return [isTeamModality(modality) && 'em equipe', category !== 'misto' && category].filter(Boolean).map(text => `, ${text}`).join('');
};

interface ChooseModalityDialogProps {
  userId: string;
  eventId: string;
  query: ReturnType<typeof useAvailableModalities>;
  /** As que servem para a pessoa e que ela ainda não tem */
  modalities: AvailableModality[];
  /** Há modalidades de outro gênero ou idade fora da lista */
  hasHiddenModalities: boolean;
  schedules: ModalityScheduleItem[] | undefined;
  onEnrolled: (modalityId: number) => void;
  onClose: () => void;
}

export function ChooseModalityDialog({ userId, eventId, query, modalities, hasHiddenModalities, schedules, onEnrolled, onClose }: ChooseModalityDialogProps) {
  const { registerMutation } = useModalityMutations(userId, eventId);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  // A pergunta é mais uma entrada no histórico: o "voltar" do celular fecha só ela, e a lista continua aberta
  const choosing = modalities.find(({ id }) => id === location.state?.choosingId);
  const choose = ({ id }: AvailableModality) => navigate(location, { state: { ...location.state, choosingId: id, formDepth: 1 } });
  // Trava na hora: o botão só desliga no próximo desenho da tela, e dois toques rápidos passam
  const isSubmittingRef = useRef(false);

  const confirmEnrollment = ({ id }: AvailableModality) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    registerMutation.mutate(id, {
      onSuccess: () => onEnrolled(id),
      onSettled: () => { isSubmittingRef.current = false; },
    });
  };

  const describeDay = ({ id }: AvailableModality) => schedules && describeSchedules(getSchedulesForModality(id, schedules));
  const open = modalities.filter(hasVacancy);
  const matching = modalities.filter(modality => matchesSearch(`${modality.nome}${describeVariant(modality)}`, search));
  const found = matching.filter(hasVacancy);
  const full = matching.filter(modality => !hasVacancy(modality));

  const renderList = () => {
    if (query.isLoading) return <LoadingState />;
    if (!query.data) return <ErrorState onRetry={() => query.refetch()} message="Não foi possível carregar as modalidades" />;
    return (
      <>
        {open.length === 0 && <p className="text-base">Não há outra modalidade aberta para você.</p>}
        {open.length > 0 && matching.length === 0 && (
          <div className="space-y-4 py-8 text-center">
            <p className="break-words text-base">Nenhuma modalidade com "{search}".</p>
            <Button variant="outline" onClick={() => setSearch('')}>Limpar busca</Button>
          </div>
        )}
        {found.length > 0 && (
          <ul className={cn('divide-y divide-border', CARD)}>
            {found.map(modality => (
              <li key={modality.id}>
                <button
                  type="button"
                  onClick={() => choose(modality)}
                  className="flex min-h-[4.5rem] w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  {/* Quando a peça chegar, o desenho do lugar entra aqui: <ModalityMini modality={modality} /> */}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-base font-semibold leading-snug">
                      {modality.nome}
                      <span className="font-normal text-muted-foreground">{describeVariant(modality)}</span>
                    </span>
                    <span className="block break-words text-sm text-muted-foreground">{describeDay(modality)}</span>
                  </span>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-primary" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {full.length > 0 && (
          <Fold title={`Sem vagas agora (${full.length})`} isOpen={!!search} className="mt-4 border-y-0">
            <ul className="space-y-1 text-base text-muted-foreground">
              {full.map(modality => <li key={modality.id} className="break-words">{modality.nome}{describeVariant(modality)}</li>)}
            </ul>
          </Fold>
        )}
        {hasHiddenModalities && (
          <p className="mt-4 text-sm text-muted-foreground">
            Só aparecem as modalidades para o seu gênero e a sua idade. Está errado?{' '}
            <Link to="/athlete-profile" className="tap-area font-medium text-primary underline">Corrija no seu perfil</Link>.
          </p>
        )}
      </>
    );
  };

  return (
    <Dialog open onOpenChange={isOpen => { if (!isOpen) onClose(); }}>
      <DialogContent
        className={cn('flex max-w-2xl flex-col overflow-hidden outline-none', FULL_SCREEN_ON_PHONE)}
        onOpenAutoFocus={event => {
          // Na busca, o foco automático abriria o teclado do celular por cima da lista
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="pr-8 text-left max-sm:pl-0">
          <DialogTitle className={DIALOG_TITLE}>Escolha uma modalidade</DialogTitle>
          <DialogDescription className="sr-only">Toque em uma modalidade para se inscrever</DialogDescription>
        </DialogHeader>
        {open.length > SEARCH_THRESHOLD && <SearchInput value={search} onChange={setSearch} label="Buscar modalidade" />}
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">{renderList()}</div>

        {choosing && (
          <ConfirmDialog
            title={`Inscrever-se em ${choosing.nome}?`}
            description="Depois da inscrição, a organização ou a sua delegação confirma a sua participação."
            confirmLabel={registerMutation.isPending ? 'Inscrevendo...' : 'Confirmar inscrição'}
            isSaving={registerMutation.isPending}
            onConfirm={() => confirmEnrollment(choosing)}
            onClose={() => navigate(-1)}
          >
            {schedules && <p className="break-words text-base font-medium max-sm:text-center">{describeDay(choosing)}</p>}
          </ConfirmDialog>
        )}
      </DialogContent>
    </Dialog>
  );
}
