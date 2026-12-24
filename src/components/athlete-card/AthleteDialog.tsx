import { useRef } from 'react';
import { UserPlus } from 'lucide-react';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useDelegacaoFiliais } from '@/hooks/useDelegacoes';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { hasRole } from '@/lib/access/roles';
import type { AthleteManagement } from '@/lib/api';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { AthleteContact } from './AthleteContact';
import { AthleteRecord } from './AthleteRecord';
import { getAthleteLine } from './athleteText';
import { EnrollAthleteDialog } from './EnrollAthleteDialog';
import { ModalityStatusItem } from './ModalityStatusItem';
import { PaymentSection } from './PaymentSection';
import { t } from '@/i18n/t';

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
  const { user } = useAuth();
  // O voltar do celular fecha só esta janela, e não a da pessoa junto
  const enrollPanel = useUrlPanel('inscrever');

  // Isenção: administração e organização para qualquer atleta; delegação só para as suas sedes.
  // O banco confere de novo.
  const canManageAll = hasRole(user, 'admin', 'organizador');
  const isDelegationRep = hasRole(user, 'delegacao');
  const { data: delegationBranchIds = [] } = useDelegacaoFiliais(isDelegationRep ? user?.id : undefined, eventId);
  const canManageExemption = !readOnly && (canManageAll || (isDelegationRep && delegationBranchIds.includes(athlete.filial_id)));

  return (
    <>
      <Dialog open inHistory onOpenChange={open => { if (!open) onClose(); }}>
        {/* O foco automático ia para o primeiro botão, e uma tecla qualquer já agia */}
        <DialogContent
          ref={contentRef}
          className="max-w-2xl p-4 focus:outline-none sm:p-6"
          onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
          // Toque fora da janela apagaria o motivo ou o valor que já foi escrito
          onInteractOutside={event => { if (contentRef.current?.querySelector('textarea, input')) event.preventDefault(); }}
        >
          <DialogHeader className="space-y-0.5 pr-9 text-left max-sm:pl-0 max-sm:pr-9">
            <DialogTitle className="break-words text-xl leading-snug">{athlete.nome_atleta}</DialogTitle>
            <DialogDescription>{getAthleteLine(athlete, athlete.id === user?.id)}</DialogDescription>
          </DialogHeader>

          {readOnly && <ReadOnlyNotice />}
          <AthleteContact athlete={athlete} />
          <PaymentSection athlete={athlete} eventId={eventId} readOnly={readOnly} canManageExemption={canManageExemption} />

          <section className="border-t pt-4">
            <h3 className="font-semibold">{t('Modalidades')}</h3>
            {athlete.modalidades.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{t('Nenhuma modalidade.')}</p>
            ) : (
              <ul className="divide-y">
                {athlete.modalidades.map(modality => (
                  <ModalityStatusItem key={modality.id} athlete={athlete} modality={modality} readOnly={readOnly} />
                ))}
              </ul>
            )}
            {!readOnly && (
              <Button variant="outline" className="mt-1 w-full sm:w-auto" onClick={() => enrollPanel.open('sim')}>
                <UserPlus />
                {t('Inscrever em modalidade')}
              </Button>
            )}
          </section>

          <AthleteRecord athlete={athlete} />
        </DialogContent>
      </Dialog>

      {user && !readOnly && enrollPanel.value && (
        <EnrollAthleteDialog
          athlete={athlete}
          eventId={eventId}
          enrolledBy={user.id}
          enrollmentType={enrollmentType}
          onClose={enrollPanel.close}
        />
      )}
    </>
  );
}
