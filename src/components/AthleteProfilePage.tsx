import { ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Lock, UserPlus } from 'lucide-react';
import { DependentRegistrationForm } from '@/components/auth/DependentRegistrationForm';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteProfile } from '@/hooks/useAthleteProfile';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { formatDateOnly } from '@/lib/dates';
import { maskBrazilianPhone, maskCpf, onlyDigits } from '@/lib/masks';
import { formatToCurrency } from '@/utils/formatters';
import { DependentsTable } from './athlete/DependentsTable';
import { EditProfileDialog } from './athlete/EditProfileDialog';

const formatPhone = (phone: string | null) => {
  const digits = onlyDigits(phone);
  const isBrazilian = digits.length <= 11 || digits.startsWith('55');
  return isBrazilian ? maskBrazilianPhone(digits) : digits;
};

const formatDocument = (type: string | null, number: string | null) => {
  if (!number) return '';
  return `${type ?? 'Documento'} ${type === 'CPF' ? maskCpf(number) : number}`;
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card className="border-border/50 shadow-sm">
    <CardHeader className="px-4 pb-3 sm:px-6">
      <CardTitle className="text-lg font-semibold">{title}</CardTitle>
    </CardHeader>
    <CardContent className="space-y-4 px-4 sm:px-6">{children}</CardContent>
  </Card>
);

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="break-words font-medium text-foreground">{children || 'Não informado'}</dd>
  </div>
);

export default function AthleteProfilePage() {
  const navigate = useNavigate();
  const { user, currentEventId } = useAuth();
  const { data: profile, isLoading, isLoadingError, refetch } = useAthleteProfile(user?.id, currentEventId);
  const [openDialog, setOpenDialog] = useState<'edit' | 'dependent' | null>(null);
  const closeDialog = () => setOpenDialog(null);

  if (isLoading) return <LoadingState />;
  if (isLoadingError || !profile || !user) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível abrir o seu perfil" />;
  }

  const paymentStatus = getPaymentStatusDisplay(profile.pagamento_status);
  const isExempt = profile.pagamento_status?.toLowerCase() === 'isento';
  const roleNames = user.papeis?.map(papel => papel.nome).join(', ');

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 md:px-4 md:py-6">
      <h1 className="text-2xl font-bold text-foreground">Meu perfil</h1>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="Meus dados">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome">{profile.nome_completo}</Field>
            <Field label="Documento">{formatDocument(profile.tipo_documento, profile.numero_documento)}</Field>
            <Field label="Data de nascimento">{formatDateOnly(profile.data_nascimento)}</Field>
            <Field label="Gênero">{profile.genero}</Field>
            <Field label="Telefone">{formatPhone(profile.telefone)}</Field>
            <Field label="E-mail">{profile.email}</Field>
          </dl>
          <Button variant="outline" className="w-full" onClick={() => setOpenDialog('edit')}>
            <Edit />
            Editar meus dados
          </Button>
        </Section>

        <Section title="Neste evento">
          <dl className="grid gap-3 sm:grid-cols-2">
            {roleNames && <Field label="Participa como">{roleNames}</Field>}
            {profile.numero_identificador && <Field label="Número">{profile.numero_identificador}</Field>}
            {profile.filial_nome && (
              <Field label="Sede">
                {profile.filial_nome}
                <span className="block text-sm font-normal text-muted-foreground">
                  {[profile.filial_cidade, profile.filial_estado].filter(Boolean).join(', ')}
                </span>
              </Field>
            )}
            {profile.pagamento_status && (
              <Field label="Pagamento">
                <span className="flex flex-wrap items-center gap-2">
                  {!isExempt && !!profile.pagamento_valor && formatToCurrency(profile.pagamento_valor)}
                  <Badge variant="outline" className={`border-transparent ${paymentStatus.className}`}>
                    {paymentStatus.label}
                  </Badge>
                </span>
              </Field>
            )}
          </dl>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => navigate('/reset-password', { state: { fromProfile: true } })}
          >
            <Lock />
            Mudar a senha
          </Button>
        </Section>
      </div>

      <Section title="Dependentes">
        <p className="text-sm text-muted-foreground">
          Inscreva aqui as crianças de até 12 anos que vão competir. A partir dos 13, cada pessoa faz o próprio cadastro.
        </p>
        {currentEventId && <DependentsTable userId={user.id} eventId={currentEventId} />}
        <Button variant="outline" className="w-full" onClick={() => setOpenDialog('dependent')}>
          <UserPlus />
          Cadastrar dependente
        </Button>
      </Section>

      {openDialog === 'edit' && <EditProfileDialog userId={user.id} profile={profile} onClose={closeDialog} />}

      <Dialog open={openDialog === 'dependent'} onOpenChange={open => { if (!open) closeDialog(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cadastrar dependente</DialogTitle>
          </DialogHeader>
          <DependentRegistrationForm onSuccess={closeDialog} onCancel={closeDialog} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
