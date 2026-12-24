import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { ENROLL_PARAM, EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { fetchRoleCodes } from '@/lib/access/eventRoles';
import { supabase } from '@/lib/supabase';
import { fetchUserProfile } from '@/services/authService';
import { t } from '@/i18n/t';

type EventAccess = 'ok' | 'not-found' | 'not-registered';

const INVALID_UUID = '22P02';

const checkEventAccess = async (eventId: string, userId: string): Promise<EventAccess> => {
  const event = await supabase.from('eventos').select('id').eq('id', eventId).maybeSingle();
  if (event.error?.code === INVALID_UUID) return 'not-found';
  if (event.error) throw event.error;
  if (!event.data) return 'not-found';

  const [registration, roles] = await Promise.all([
    supabase.from('inscricoes_eventos').select('evento_id').eq('evento_id', eventId).eq('usuario_id', userId).limit(1),
    fetchRoleCodes(userId, eventId),
  ]);
  if (registration.error) throw registration.error;

  if (registration.data.length > 0 || roles.length > 0) return 'ok';
  // Lido aqui: ao abrir o link, o perfil da pessoa ainda pode estar carregando
  return (await fetchUserProfile(userId, null)).is_master ? 'ok' : 'not-registered';
};

/** Link direto para um evento: confere se ele existe e se a pessoa participa antes de abrir. */
const EventDetailsPage = () => {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const { user, setCurrentEventId } = useAuth();
  const navigate = useNavigate();

  const { data: access, isError, refetch } = useQuery({
    queryKey: ['event-access', eventId, user?.id],
    queryFn: () => checkEventAccess(eventId, user!.id),
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (!access) return;
    if (access === 'ok') {
      setCurrentEventId(eventId);
      navigate('/dashboard', { replace: true });
      return;
    }
    if (access === 'not-registered') {
      navigate(`/event/${eventId}?${ENROLL_PARAM}=1`, { replace: true });
      return;
    }
    toast.warning(t('Este evento não está mais disponível. Escolha outro.'));
    navigate(EVENT_SELECTION_ROUTE, { replace: true });
  }, [access, eventId, navigate, setCurrentEventId]);

  if (isError) {
    return (
      <div className="pb-8 text-center">
        <ErrorState onRetry={() => refetch()} message={t('Não foi possível abrir o evento')} />
        <Button asChild variant="outline"><Link to={EVENT_SELECTION_ROUTE}>{t('Ver os meus eventos')}</Link></Button>
      </div>
    );
  }

  return <LoadingState />;
};

export default EventDetailsPage;
