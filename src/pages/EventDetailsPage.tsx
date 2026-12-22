import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { fetchRoleCodes } from '@/lib/access/eventRoles';
import { supabase } from '@/lib/supabase';

type EventAccess = 'ok' | 'not-found' | 'not-registered';

const INVALID_UUID = '22P02';

const checkEventAccess = async (eventId: string, userId: string, isMaster: boolean): Promise<EventAccess> => {
  const event = await supabase.from('eventos').select('id').eq('id', eventId).maybeSingle();
  if (event.error?.code === INVALID_UUID) return 'not-found';
  if (event.error) throw event.error;
  if (!event.data) return 'not-found';
  if (isMaster) return 'ok';

  const [registration, roles] = await Promise.all([
    supabase.from('inscricoes_eventos').select('evento_id').eq('evento_id', eventId).eq('usuario_id', userId).limit(1),
    fetchRoleCodes(userId, eventId),
  ]);
  if (registration.error) throw registration.error;

  return registration.data.length > 0 || roles.length > 0 ? 'ok' : 'not-registered';
};

/** Link direto para um evento: confere se ele existe e se a pessoa participa antes de abrir. */
const EventDetailsPage = () => {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const { user, setCurrentEventId } = useAuth();
  const navigate = useNavigate();

  const { data: access, isError, refetch } = useQuery({
    queryKey: ['event-access', eventId, user?.id],
    queryFn: () => checkEventAccess(eventId, user!.id, !!user!.is_master),
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (!access) return;
    if (access === 'ok') {
      setCurrentEventId(eventId);
      navigate('/dashboard', { replace: true });
      return;
    }
    toast.warning(access === 'not-found'
      ? 'Este evento não está mais disponível. Escolha outro.'
      : 'Você ainda não está inscrito neste evento. Inscreva-se para entrar.');
    navigate(EVENT_SELECTION_ROUTE, { replace: true });
  }, [access, eventId, navigate, setCurrentEventId]);

  if (isError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível abrir o evento" />;
  }

  return <LoadingState />;
};

export default EventDetailsPage;
