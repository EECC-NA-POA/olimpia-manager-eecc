import { Navigate, useLocation } from 'react-router-dom';
import { RedirectIfLoggedIn } from '@/components/auth/RedirectIfLoggedIn';
import { EventsHome } from '@/components/public-events/EventsHome';
import { isRecoveryLink } from '@/lib/access/recoveryLink';

const Index = () => {
  const { search, hash } = useLocation();

  // O servidor de e-mail às vezes devolve o link de recuperação na página inicial
  if (isRecoveryLink(search, hash)) {
    return <Navigate to={{ pathname: '/reset-password', search, hash }} replace />;
  }

  return (
    <RedirectIfLoggedIn>
      <EventsHome />
    </RedirectIfLoggedIn>
  );
};

export default Index;
