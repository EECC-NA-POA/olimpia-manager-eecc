import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trophy } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useModalityMutations } from '@/hooks/useModalityMutations';
import { hasVacancy } from '@/lib/modalityEligibility';
import { AvailableModality } from '../hooks/useAvailableModalities';
import { ModalityScheduleItem, getSchedulesForModality } from '../hooks/useModalitySchedules';
import { ModalityCard, ModalitySchedules, Representative } from './ModalityDetails';

/** Com poucas modalidades, a busca só ocupa espaço no celular */
const SEARCH_THRESHOLD = 6;

interface AvailableModalitiesCardProps {
  id: string;
  modalities: AvailableModality[];
  /** Há modalidades de outro gênero ou idade fora da lista */
  hasHiddenModalities: boolean;
  userId: string;
  eventId: string;
  getRepresentatives: (modalityId: number) => Representative[];
  modalitySchedules: ModalityScheduleItem[];
}

// Ignora acento e maiúscula: "volei" encontra "Vôlei"
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function AvailableModalitiesCard({
  id,
  modalities,
  hasHiddenModalities,
  userId,
  eventId,
  getRepresentatives,
  modalitySchedules,
}: AvailableModalitiesCardProps) {
  const { registerMutation } = useModalityMutations(userId, eventId);
  const [search, setSearch] = useState('');
  const [choosing, setChoosing] = useState<AvailableModality | null>(null);
  // Trava na hora: o botão só desliga no próximo desenho da tela, e dois toques rápidos passam
  const isSubmittingRef = useRef(false);

  const confirmEnrollment = () => {
    if (!choosing || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    registerMutation.mutate(choosing.id, {
      onSuccess: () => setChoosing(null),
      onSettled: () => { isSubmittingRef.current = false; },
    });
  };

  const found = modalities.filter(({ nome, categoria }) =>
    normalize(`${nome} ${categoria ?? ''}`).includes(normalize(search.trim()))
  );

  return (
    <Card id={id} className="scroll-mt-20 border-border/50 shadow-sm">
      <CardHeader className="space-y-3 px-4 pb-3 sm:px-6">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <Trophy className="h-5 w-5 shrink-0 text-primary" />
          Modalidades disponíveis
        </CardTitle>
        {modalities.length > SEARCH_THRESHOLD && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Buscar modalidade"
              placeholder="Buscar modalidade"
              value={search}
              onChange={event => setSearch(event.target.value)}
              className="pl-9"
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4 px-4 sm:px-6">
        {modalities.length === 0 && (
          <p className="text-sm text-muted-foreground">Não há outras modalidades abertas para você neste momento.</p>
        )}
        {modalities.length > 0 && found.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma modalidade encontrada com "{search}".</p>
        )}

        {found.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {found.map(modality => {
              const isAvailable = hasVacancy(modality);
              return (
                <ModalityCard
                  key={modality.id}
                  nome={modality.nome}
                  tipo={modality.tipo_modalidade}
                  categoria={modality.categoria}
                  schedules={getSchedulesForModality(modality.id, modalitySchedules)}
                  representatives={getRepresentatives(modality.id)}
                >
                  <Button className="w-full" disabled={!isAvailable} onClick={() => setChoosing(modality)}>
                    {isAvailable ? 'Inscrever-se' : 'Sem vagas'}
                  </Button>
                </ModalityCard>
              );
            })}
          </div>
        )}

        {hasHiddenModalities && (
          <p className="text-sm text-muted-foreground">
            Só aparecem as modalidades para o seu gênero e a sua idade. Se algum desses dados estiver errado,{' '}
            <Link to="/athlete-profile" className="tap-area font-medium text-primary underline">corrija no seu perfil</Link>.
          </p>
        )}
      </CardContent>

      <AlertDialog
        open={!!choosing}
        onOpenChange={open => { if (!open && !registerMutation.isPending) setChoosing(null); }}
      >
        {choosing && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Inscrever-se em {choosing.nome}?</AlertDialogTitle>
              <AlertDialogDescription>
                Depois da inscrição, a organização ou a sua delegação confirma a sua participação.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ModalitySchedules schedules={getSchedulesForModality(choosing.id, modalitySchedules)} />
            <AlertDialogFooter>
              <AlertDialogCancel disabled={registerMutation.isPending}>Voltar</AlertDialogCancel>
              <Button disabled={registerMutation.isPending} onClick={confirmEnrollment}>
                {registerMutation.isPending ? 'Inscrevendo...' : 'Confirmar inscrição'}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </Card>
  );
}
