import { type ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChildrenSection } from '@/components/athlete-dashboard/components/ChildrenSection';
import { SchedulesError } from '@/components/athlete-dashboard/components/ModalityDays';
import { CARD, Section } from '@/components/athlete-dashboard/components/Section';
import { useDependentEnrollments } from '@/components/athlete-dashboard/hooks/useDependentEnrollments';
import { useModalityContacts } from '@/components/athlete-dashboard/hooks/useModalityContacts';
import { useModalitySchedules } from '@/components/athlete-dashboard/hooks/useModalitySchedules';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { EmailText } from '@/components/ui/email-text';
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteProfile } from '@/hooks/useAthleteProfile';
import { useEventData } from '@/hooks/useEventData';
import { ATHLETE_DASHBOARD, getAthleteDashboardLabel } from '@/lib/access/athleteDashboard';
import { formatDateOnly } from '@/lib/dates';
import { formatDocument, formatPhone } from '@/lib/masks';
import { cn } from '@/lib/utils';
import { EditProfileDialog, type ProfileField } from './athlete/EditProfileDialog';
import { rich, t, tSaved } from '@/i18n/t';

interface InfoRowProps {
  label: string;
  children: ReactNode;
  onChange?: () => void;
}

const InfoRow = ({ label, children, onChange }: InfoRowProps) => (
  <div className="flex min-h-16 items-center justify-between gap-3 py-2 pl-4 pr-2">
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words text-base text-foreground">{children || t('Não informado')}</dd>
    </div>
    {onChange && (
      <dd className="shrink-0">
        <Button variant="link" className="px-3 text-base underline" aria-label={t`Mudar ${label.toLowerCase()}`} onClick={onChange}>{t('Mudar')}</Button>
      </dd>
    )}
  </div>
);

export default function AthleteProfilePage() {
  const navigate = useNavigate();
  const { user, currentEventId } = useAuth();
  const { data: profile, isLoading, refetch } = useAthleteProfile(user?.id, currentEventId);
  const [editingField, setEditingField] = useState<ProfileField | null>(null);

  if (isLoading) return <LoadingState />;
  if (!profile || !user) {
    return <ErrorState onRetry={() => refetch()} message={t('Não foi possível abrir o seu perfil')} />;
  }

  const roleNames = user.papeis?.map(papel => tSaved(papel.nome)).join(', ');
  const dashboardLabel = getAthleteDashboardLabel(user);

  return (
    <div className="max-w-5xl">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <Section title={t('Meus dados')}>
          <dl className={cn('divide-y divide-border', CARD)}>
            <InfoRow label={t('Nome')} onChange={() => setEditingField('nome')}>{profile.nome_completo}</InfoRow>
            <InfoRow label={t('Nascimento')} onChange={() => setEditingField('data_nascimento')}>{formatDateOnly(profile.data_nascimento)}</InfoRow>
            <InfoRow label={t('Gênero')} onChange={() => setEditingField('genero')}>{profile.genero && tSaved(profile.genero)}</InfoRow>
            <InfoRow label={t('Telefone')} onChange={() => setEditingField('telefone')}>{formatPhone(profile.telefone)}</InfoRow>
            <InfoRow label={t('Senha')} onChange={() => navigate('/reset-password', { state: { fromProfile: true } })}>••••••••</InfoRow>
            <InfoRow label={t('E-mail')}>{profile.email && <EmailText text={profile.email} />}</InfoRow>
            <InfoRow label={t('Documento')}>{formatDocument(profile.tipo_documento, profile.numero_documento)}</InfoRow>
          </dl>
          <p className="text-sm text-muted-foreground">{t('Para mudar o e-mail ou o documento, fale com a organização.')}</p>
        </Section>

        <div className="space-y-8">
          <Section title={t('Neste evento')}>
            <dl className={cn('divide-y divide-border', CARD)}>
              {profile.numero_identificador && <InfoRow label={t('Número')}>{profile.numero_identificador}</InfoRow>}
              {roleNames && <InfoRow label={t('Participa como')}>{roleNames}</InfoRow>}
              {profile.filial_nome && (
                <InfoRow label={t('Sede')}>
                  {profile.filial_nome}
                  <span className="block text-sm text-muted-foreground">
                    {[profile.filial_cidade, profile.filial_estado].filter(Boolean).join(', ')}
                  </span>
                </InfoRow>
              )}
            </dl>
            {dashboardLabel && (
              <p className="text-sm text-muted-foreground">
                {rich`Pagamento, modalidades e crianças ficam na tela ${<Link to={ATHLETE_DASHBOARD} className="tap-area font-medium text-primary underline">{dashboardLabel}</Link>}.`}
              </p>
            )}
          </Section>
          {!dashboardLabel && currentEventId && <StaffChildren userId={user.id} eventId={currentEventId} branchId={profile.filial_id} />}
        </div>
      </div>

      {editingField && (
        <EditProfileDialog field={editingField} userId={user.id} profile={profile} onClose={() => setEditingField(null)} />
      )}
    </div>
  );
}

/** Quem só trabalha no evento não tem o painel do atleta no menu: as crianças dele ficam aqui */
function StaffChildren({ userId, eventId, branchId }: { userId: string; eventId: string; branchId: string | null }) {
  const event = useEventData(eventId);
  const dependents = useDependentEnrollments(userId, eventId);
  const schedules = useModalitySchedules(eventId);
  const contacts = useModalityContacts(eventId, branchId);

  if (event.isLoading || schedules.isLoading) return null;
  if (!event.data) return <ErrorState compact message={t('Não foi possível carregar as crianças')} onRetry={() => event.refetch()} />;
  return (
    <>
      {!schedules.data && !!dependents.data?.length && <SchedulesError onRetry={() => schedules.refetch()} />}
      <ChildrenSection event={event.data} query={dependents} schedules={schedules.data} contacts={contacts} />
    </>
  );
}
