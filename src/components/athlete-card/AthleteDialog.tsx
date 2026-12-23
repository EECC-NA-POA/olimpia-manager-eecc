import { useRef, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useDelegacaoFiliais } from '@/hooks/useDelegacoes';
import { hasRole } from '@/lib/access/roles';
import type { AthleteManagement } from '@/lib/api';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { AthleteBadges } from './AthleteBadges';
import { AthleteInfoGrid } from './AthleteInfoGrid';
import { EnrollAthleteDialog } from './EnrollAthleteDialog';
import { ModalityStatusItem } from './ModalityStatusItem';
import { PaymentSection } from './PaymentSection';

interface AthleteDialogProps {
  athlete: AthleteManagement;
  eventId: string;
  enrollmentType: EnrollmentType;
  readOnly: boolean;
  onClose: () => void;
}

/** Tudo o que a organização e a delegação fazem com um atleta: contato, pagamento e modalidades */
export function AthleteDialog({ athlete, eventId, enrollmentType, readOnly, onClose }: AthleteDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const { user } = useAuth();

  // Isenção: administração e organização para qualquer atleta; delegação só para as suas sedes.
  // O banco confere de novo.
  const canManageAll = hasRole(user, 'admin', 'organizador');
  const isDelegationRep = hasRole(user, 'delegacao');
  const { data: delegationBranchIds = [] } = useDelegacaoFiliais(isDelegationRep ? user?.id : undefined, eventId);
  const canManageExemption = !readOnly && (canManageAll || (isDelegationRep && delegationBranchIds.includes(athlete.filial_id)));

  return (
    <>
      <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
        {/* O foco automático ia para uma caixa de situação, e uma tecla qualquer já gravava */}
        <DialogContent
          ref={contentRef}
          className="max-w-2xl gap-6 p-4 focus:outline-none sm:p-6"
          onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
          // Toque fora da janela apagaria o motivo que já foi escrito
          onInteractOutside={event => { if (contentRef.current?.querySelector('textarea')) event.preventDefault(); }}
        >
          <DialogHeader className="text-left max-sm:px-0">
            <DialogTitle className="break-words pr-8 text-xl leading-snug">{athlete.nome_atleta}</DialogTitle>
            <DialogDescription className="sr-only">Contato, pagamento e modalidades</DialogDescription>
            <div className="flex flex-wrap gap-1.5">
              <AthleteBadges athlete={athlete} isCurrentUser={athlete.id === user?.id} />
            </div>
          </DialogHeader>

          <AthleteInfoGrid athlete={athlete} />

          {readOnly && <ReadOnlyNotice />}

          <PaymentSection athlete={athlete} eventId={eventId} readOnly={readOnly} canManageExemption={canManageExemption} />

          <section className="space-y-3">
            <h3 className="text-base font-semibold">Modalidades</h3>
            {athlete.modalidades.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma modalidade.</p>
            ) : (
              <ul className="space-y-3">
                {athlete.modalidades.map(modality => (
                  <ModalityStatusItem key={modality.id} athlete={athlete} modality={modality} readOnly={readOnly} />
                ))}
              </ul>
            )}
            {!readOnly && user && (
              <Button variant="outline" className="w-full" onClick={() => setIsEnrolling(true)}>
                <UserPlus className="mr-2 h-4 w-4" />
                Inscrever em modalidade
              </Button>
            )}
          </section>
        </DialogContent>
      </Dialog>

      {user && isEnrolling && (
        <EnrollAthleteDialog
          athlete={athlete}
          eventId={eventId}
          enrolledBy={user.id}
          enrollmentType={enrollmentType}
          onClose={() => setIsEnrolling(false)}
        />
      )}
    </>
  );
}
