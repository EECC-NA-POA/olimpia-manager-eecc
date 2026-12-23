import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { EVENT_SELECTION_ROUTE, isOutsideEventPath, isPublicPath } from '@/constants/routes';
import { hasRole } from '@/lib/access/roles';

export const useNavigation = () => {
  const { user, signOut, currentEventId, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const roles = useMemo(() => ({
    isOrganizer: hasRole(user, 'organizador'),
    isAthlete: hasRole(user, 'atleta'),
    isDelegationRep: hasRole(user, 'delegacao'),
    isPublicGeral: hasRole(user, 'publico'),
    isAdmin: hasRole(user, 'admin'),
    isJudge: hasRole(user, 'juiz'),
    isFilosofoMonitor: hasRole(user, 'monitor'),
    isMaster: hasRole(user, 'master'),
  }), [user]);

  // Telas do evento sem evento escolhido: leva à escolha
  useEffect(() => {
    const { pathname } = location;
    const needsEvent = !isPublicPath(pathname)
      && !isOutsideEventPath(pathname)
      && !pathname.startsWith('/events/');
    if (!loading && user && !currentEventId && needsEvent) {
      navigate(EVENT_SELECTION_ROUTE, { replace: true });
    }
  }, [loading, user, currentEventId, location, navigate]);

  return { user, roles, signOut, currentEventId, rolesLoaded: Array.isArray(user?.papeis) };
};
