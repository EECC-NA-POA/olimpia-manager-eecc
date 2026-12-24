import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { isEventPagePath, takeReturnTo } from '@/lib/access/returnTo';
import type { EnrollmentOption } from './useEventQuery';
import { useEventRegistration } from './useEventRegistration';
import { t } from '@/i18n/t';

/** Entrar em um evento, e se inscrever para entrar */
export function useEventEntry() {
  const navigate = useNavigate();
  const { user, setCurrentEventId, reloadProfile } = useAuth();
  const { mutateAsync: register } = useEventRegistration(user?.id);

  const openEvent = (eventId: string) => {
    setCurrentEventId(eventId);
    const pending = takeReturnTo();
    // Já escolheu o evento: não volta para a página de divulgação
    navigate(pending && !isEventPagePath(pending) ? pending : '/dashboard');
  };

  const enroll = async (eventId: string, option: EnrollmentOption) => {
    await register({ eventId, option });
    toast.success(t('Inscrição feita! Agora você faz parte do evento.'));
    reloadProfile(); // a inscrição deu um papel novo, talvez no evento já aberto
    openEvent(eventId);
  };

  return { openEvent, enroll };
}
