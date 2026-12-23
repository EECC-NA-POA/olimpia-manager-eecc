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
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteProfile } from '@/hooks/useAthleteProfile';
import { useEventData } from '@/hooks/useEventData';
import { ATHLETE_DASHBOARD, getAthleteDashboardLabel } from '@/lib/access/athleteDashboard';
import { formatDateOnly } from '@/lib/dates';
import { formatDocument, formatPhone } from '@/lib/masks';
import { cn } from '@/lib/utils';
import { EditProfileDialog, type ProfileField } from './athlete/EditProfileDialog';

interface InfoRowProps {
  label: string;
  children: ReactNode;
  onChange?: () => void;
}

const InfoRow = ({ label, children, onChange }: InfoRowProps) => (
  <div className="flex min-h-16 items-center justify-between gap-3 py-2 pl-4 pr-2">
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words text-base text-foreground">{children || 'Não informado'}</dd>
    </div>
    {onChange && (
      <dd className="shrink-0">
        <Button variant="link" className="px-3 text-base underline" aria-label={`Mudar ${label.toLowerCase()}`} onClick={onChange}>Mudar</Button>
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
    return <ErrorState onRetry={() => refetch()} message="Não foi possível abrir o seu perfil" />;
  }

  const roleNames = user.papeis?.map(papel => papel.nome).join(', ');
  const dashboardLabel = getAthleteDashboardLabel(user);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 md:px-4 md:py-6">
      <h1 className="text-2xl font-bold text-foreground">Meu perfil</h1>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <Section title="Meus dados">
          <dl className={cn('divide-y divide-border', CARD)}>
            <InfoRow label="Nome" onChange={() => setEditingField('nome')}>{profile.nome_completo}</InfoRow>
            <InfoRow label="Nascimento" onChange={() => setEditingField('data_nascimento')}>{formatDateOnly(profile.data_nascimento)}</InfoRow>
            <InfoRow label="Gênero" onChange={() => setEditingField('genero')}>{profile.genero}</InfoRow>
            <InfoRow label="Telefone" onChange={() => setEditingField('telefone')}>{formatPhone(profile.telefone)}</InfoRow>
            <InfoRow label="Senha" onChange={() => navigate('/reset-password', { state: { fromProfile: true } })}>••••••••</InfoRow>
            <InfoRow label="E-mail">{profile.email}</InfoRow>
            <InfoRow label="Documento">{formatDocument(profile.tipo_documento, profile.numero_documento)}</InfoRow>
          </dl>
          <p className="text-sm text-muted-foreground">Para mudar o e-mail ou o documento, fale com a organização.</p>
        </Section>

        <div className="space-y-8">
          <Section title="Neste evento">
            <dl className={cn('divide-y divide-border', CARD)}>
              {profile.numero_identificador && <InfoRow label="Número">{profile.numero_identificador}</InfoRow>}
              {roleNames && <InfoRow label="Participa como">{roleNames}</InfoRow>}
              {profile.filial_nome && (
                <InfoRow label="Sede">
                  {profile.filial_nome}
                  <span className="block text-sm text-muted-foreground">
                    {[profile.filial_cidade, profile.filial_estado].filter(Boolean).join(', ')}
                  </span>
                </InfoRow>
              )}
            </dl>
            {dashboardLabel && (
              <p className="text-sm text-muted-foreground">
                Pagamento, modalidades e crianças ficam no{' '}
                <Link to={ATHLETE_DASHBOARD} className="tap-area font-medium text-primary underline">{dashboardLabel}</Link>.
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
  if (!event.data) return <ErrorState compact message="Não foi possível carregar as crianças" onRetry={() => event.refetch()} />;
  return (
    <>
      {!schedules.data && !!dependents.data?.length && <SchedulesError onRetry={() => schedules.refetch()} />}
      <ChildrenSection event={event.data} query={dependents} schedules={schedules.data} contacts={contacts} />
    </>
  );
}
