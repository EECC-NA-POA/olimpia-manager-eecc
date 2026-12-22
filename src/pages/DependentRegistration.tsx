import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { DependentForm } from '@/components/athlete/dependent/DependentForm';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useEventData } from '@/hooks/useEventData';
import { getEnrollmentClosedMessage } from '@/lib/eventEnrollment';

export default function DependentRegistration() {
  const { user, currentEventId } = useAuth();
  const { key } = useLocation();
  const navigate = useNavigate();
  const { data: event, isLoading, refetch } = useEventData(currentEventId);
  const [registeredName, setRegisteredName] = useState<string | null>(null);

  if (!user || !currentEventId || isLoading) return <LoadingState />;
  if (!event) return <ErrorState message="Não foi possível abrir o cadastro" onRetry={() => refetch()} />;

  const closedMessage = getEnrollmentClosedMessage(event);

  // Quem abriu direto por este endereço não tem para onde voltar
  const leave = () => key === 'default' ? navigate('/athlete-profile', { replace: true }) : navigate(-1);
  const exitButton = (
    <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={leave}>
      <ArrowLeft className="mr-2 h-4 w-4" />
      Voltar
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-lg md:py-6">
      <h1 className="sr-only">Cadastrar dependente</h1>
      <Card className="border-border/50 shadow-sm">
        <CardContent className="px-4 pt-3 sm:px-6">
          {registeredName ? (
            <Registered name={registeredName} onAnother={() => setRegisteredName(null)} />
          ) : closedMessage ? (
            <div className="space-y-3">
              {exitButton}
              <p className="rounded-lg bg-muted p-3 text-sm">{closedMessage}</p>
            </div>
          ) : (
            <DependentForm
              guardianId={user.id}
              eventId={currentEventId}
              exitButton={exitButton}
              onRegistered={setRegisteredName}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Registered({ name, onAnother }: { name: string; onAnother: () => void }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  return (
    <div className="space-y-4 pt-6 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
      <div className="space-y-2">
        <h2 ref={titleRef} tabIndex={-1} className="break-words text-xl font-bold outline-none">{name} está no evento!</h2>
        <p className="text-muted-foreground">
          As modalidades ficam aguardando a confirmação da organização. No seu perfil você acompanha a criança e vê se há
          taxa a pagar.
        </p>
      </div>
      <div className="space-y-2">
        <Button asChild className="w-full"><Link to="/athlete-profile" replace>Ver no meu perfil</Link></Button>
        <Button variant="outline" className="w-full" onClick={onAnother}>Cadastrar outra criança</Button>
      </div>
    </div>
  );
}
