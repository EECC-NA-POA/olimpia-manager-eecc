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
import { ATHLETE_DASHBOARD, getAthleteDashboardLabel } from '@/lib/access/athleteDashboard';
import { getEnrollmentClosedMessage } from '@/lib/eventEnrollment';

export default function DependentRegistration() {
  const { user, currentEventId } = useAuth();
  const { key } = useLocation();
  const navigate = useNavigate();
  const { data: event, isLoading, refetch } = useEventData(currentEventId);
  const [registeredName, setRegisteredName] = useState<string | null>(null);

  if (!user || !currentEventId || isLoading) return <LoadingState />;
  if (!event) return <ErrorState message="Não foi possível abrir a inscrição" onRetry={() => refetch()} />;

  const closedMessage = getEnrollmentClosedMessage(event);
  const dashboardLabel = getAthleteDashboardLabel(user);
  const childrenPath = dashboardLabel ? ATHLETE_DASHBOARD : '/athlete-profile';

  // Quem abriu direto por este endereço não tem para onde voltar
  const leave = () => key === 'default' ? navigate(childrenPath, { replace: true }) : navigate(-1);
  const exitButton = (
    <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={leave}>
      <ArrowLeft className="mr-2 h-4 w-4" />
      Voltar
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-lg md:py-6">
      <h1 className="sr-only">Inscrever criança</h1>
      <Card className="border-border/50 shadow-sm">
        <CardContent className="px-4 pt-3 sm:px-6">
          {registeredName ? (
            <Registered
              name={registeredName}
              childrenPath={childrenPath}
              childrenPlace={dashboardLabel ?? 'seu perfil'}
              onAnother={() => setRegisteredName(null)}
            />
          ) : closedMessage ? (
            <div className="space-y-3">
              {exitButton}
              <p className="rounded-lg bg-muted p-3 text-base">{closedMessage}</p>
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

interface RegisteredProps {
  name: string;
  /** Onde a pessoa acompanha as crianças que inscreveu */
  childrenPath: string;
  childrenPlace: string;
  onAnother: () => void;
}

function Registered({ name, childrenPath, childrenPlace, onAnother }: RegisteredProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  return (
    <div className="space-y-5 pt-6 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
      <div className="space-y-2">
        <h2 ref={titleRef} tabIndex={-1} className="break-words text-xl font-bold outline-none">Pronto! {name} está no evento.</h2>
        <p className="text-base text-muted-foreground">A organização confirma as modalidades, e você acompanha tudo no {childrenPlace}.</p>
      </div>
      <div className="space-y-2">
        <Button asChild className="h-12 w-full text-base"><Link to={childrenPath} replace>Ver no {childrenPlace}</Link></Button>
        <Button variant="outline" className="h-12 w-full text-base" onClick={onAnother}>Inscrever outra criança</Button>
      </div>
    </div>
  );
}
