import { useState } from 'react';
import { ClipboardList, MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WhatsAppGroup, findGroupLinkForModality } from '@/hooks/useModalityGroups';
import { useModalityMutations } from '@/hooks/useModalityMutations';
import { getModalityStatusDisplay, isActiveEnrollment, isConfirmedEnrollment } from '@/lib/athleteStatus';
import { RegisteredModality } from '@/types/modality';
import { ModalityScheduleItem, getSchedulesForModality } from '../hooks/useModalitySchedules';
import { ModalityCard, Representative } from './ModalityDetails';
import { WithdrawDialog } from './WithdrawDialog';

interface MyEnrollmentsCardProps {
  enrollments: RegisteredModality[];
  userId: string;
  eventId: string;
  readOnly: boolean;
  getRepresentatives: (modalityId: number) => Representative[];
  modalitySchedules: ModalityScheduleItem[];
  modalityGroups: WhatsAppGroup[];
}

export function MyEnrollmentsCard({
  enrollments,
  userId,
  eventId,
  readOnly,
  getRepresentatives,
  modalitySchedules,
  modalityGroups,
}: MyEnrollmentsCardProps) {
  const { withdrawMutation } = useModalityMutations(userId, eventId);
  const [withdrawing, setWithdrawing] = useState<RegisteredModality | null>(null);

  const active = enrollments.filter(enrollment => isActiveEnrollment(enrollment.status));
  const activeModalityIds = active.map(enrollment => enrollment.modalidade.id);
  const inactive = enrollments.filter(
    enrollment => !isActiveEnrollment(enrollment.status) && !activeModalityIds.includes(enrollment.modalidade.id)
  );

  return (
    <Card className="border-border/50 shadow-sm">
      <CardHeader className="px-4 pb-3 sm:px-6">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <ClipboardList className="h-5 w-5 shrink-0 text-primary" />
          Minhas inscrições
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4 sm:px-6">
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">Você não está inscrito em nenhuma modalidade.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {active.map(enrollment => {
              const { modalidade } = enrollment;
              const group = isConfirmedEnrollment(enrollment.status)
                ? findGroupLinkForModality(modalityGroups, modalidade.id)
                : null;

              return (
                <ModalityCard
                  key={enrollment.id}
                  nome={modalidade.nome}
                  tipo={modalidade.tipo_modalidade}
                  categoria={modalidade.categoria}
                  badge={getModalityStatusDisplay(enrollment.status)}
                  schedules={getSchedulesForModality(modalidade.id, modalitySchedules)}
                  representatives={getRepresentatives(modalidade.id)}
                >
                  {group && (
                    <Button asChild variant="outline" className="w-full border-green-300 bg-green-50 text-green-800 hover:bg-green-100">
                      <a href={group.link} target="_blank" rel="noopener noreferrer">
                        <MessageCircle />
                        <span className="truncate">Grupo {group.nome}</span>
                      </a>
                    </Button>
                  )}
                  {!readOnly && (
                    <Button
                      variant="outline"
                      className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setWithdrawing(enrollment)}
                    >
                      Desistir
                    </Button>
                  )}
                </ModalityCard>
              );
            })}
          </div>
        )}

        {inactive.length > 0 && (
          <ul className="divide-y rounded-lg border border-border/50" aria-label="Inscrições canceladas">
            {inactive.map(enrollment => {
              const { label, className } = getModalityStatusDisplay(enrollment.status);
              return (
                <li key={enrollment.id} className="flex items-center justify-between gap-2 px-4 py-3 text-sm text-muted-foreground">
                  {enrollment.modalidade.nome}
                  <Badge variant="outline" className={`shrink-0 border-transparent ${className}`}>{label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      {withdrawing && (
        <WithdrawDialog
          modalityName={withdrawing.modalidade.nome}
          isSaving={withdrawMutation.isPending}
          onClose={() => setWithdrawing(null)}
          onConfirm={justificativa => withdrawMutation.mutate(
            { inscricaoId: withdrawing.id, justificativa },
            { onSuccess: () => setWithdrawing(null) }
          )}
        />
      )}
    </Card>
  );
}
