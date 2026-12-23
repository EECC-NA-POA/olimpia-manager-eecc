
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNavigation } from '@/hooks/useNavigation';
import { AREAS, getHomePath, hasRole, showsInMenu } from '@/lib/access/roles';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useUnreadNotificationsCount } from '@/hooks/useUnreadNotificationsCount';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { useDependents } from '@/hooks/useDependents';
import { User, Users, Calendar, Gavel, Settings2, ClipboardList, Calendar as CalendarIcon, BookOpen, LogOut, UserCheck, Bell, Crown, LayoutDashboard, Trophy, Waves } from 'lucide-react';
import { MenuItem } from '../types';

export const useMenuItems = (onLogout: () => void) => {
  const navigate = useNavigate();
  const { user, currentEventId } = useNavigation();
  const unreadCount = useUnreadNotificationsCount();
  const { activeEvent } = useActiveEvent();
  const isAthlete = hasRole(user, 'atleta');
  const { data: dependents } = useDependents(isAthlete || hasRole(user, 'publico') ? user?.id : undefined, currentEventId);
  const hasDependents = !!dependents?.length;
  const hasScoresPage = isAthlete || hasDependents;

  // Atleta, responsável (PGR) e quem ainda não tem papel usam o mesmo painel
  const hasPersonalDashboard = hasRole(user, 'atleta', 'publico') || user?.papeis?.length === 0;

  // Com outro papel mais abrangente, a tela inicial é a dele e esta precisa de nome próprio
  const personalLabel = getHomePath(user) === '/athlete-dashboard' ? 'Início' : 'Painel do Atleta';

  // Memoize menu items to prevent recalculation on every render
  const menuItems: MenuItem[] = useMemo(() => {
    const items: MenuItem[] = [];

    // Add items in the same order as the mobile menu

    // 1. Início (ou Painel do Atleta)
    if (hasPersonalDashboard) {
      items.push({
        path: "/athlete-dashboard",
        label: personalLabel,
        icon: <LayoutDashboard className="h-5 w-5" />,
        tooltip: personalLabel
      });
    }

    // Pontuações: para quem compete ou tem criança competindo, em evento com o módulo de Pontuação
    if (hasScoresPage && activeEvent?.has_scores !== false) {
      const label = hasDependents ? 'Pontuações' : 'Minhas pontuações';
      items.push({
        path: "/scores",
        label,
        icon: <Trophy className="h-5 w-5" />,
        tooltip: label
      });
    }

    // 2. Cronograma (Schedule) - for all roles
    items.push({
      path: "/cronograma",
      label: "Cronograma",
      icon: <Calendar className="h-5 w-5" />,
      tooltip: "Cronograma"
    });

    // 3. Regulamento (Regulations) - for all roles
    items.push({
      path: "/regulamento",
      label: "Regulamento",
      icon: <BookOpen className="h-5 w-5" />,
      tooltip: "Regulamento"
    });

    // 4. Notificações (Notifications) - for all roles
    items.push({
      path: "/notifications",
      label: "Notificações",
      icon: <Bell className="h-5 w-5" />,
      tooltip: "Notificações",
      badge: unreadCount
    });

    // 5. Organizador (Organizer)
    if (showsInMenu(user, 'organizador')) {
      items.push({
        path: AREAS.organizador.path,
        label: "Organizador",
        icon: <Users className="h-5 w-5" />,
        tooltip: "Organizador"
      });
    }

    // Quem vai em cada raia, alvo, quadra: também aparece para o juiz (depende do módulo de Pontuação)
    if (showsInMenu(user, 'provas') && activeEvent?.has_scores !== false) {
      items.push({
        path: AREAS.provas.path,
        label: "Montar provas",
        icon: <Waves className="h-5 w-5" />,
        tooltip: "Montar provas"
      });
    }

    // 6. Delegação (Delegation)
    if (showsInMenu(user, 'delegacao')) {
      items.push({
        path: AREAS.delegacao.path,
        label: "Delegação",
        icon: <Users className="h-5 w-5" />,
        tooltip: "Delegação"
      });
    }

    // 7. Filósofo Monitor - ÚNICA ENTRADA NO MENU (Depende do módulo de Chamadas)
    if (showsInMenu(user, 'monitor') && (activeEvent?.has_attendance !== false)) {
      items.push({
        path: AREAS.monitor.path,
        label: "Filósofo Monitor",
        icon: <UserCheck className="h-5 w-5" />,
        tooltip: "Filósofo Monitor"
      });
    }

    // 8. Juiz (Judge) (Depende do módulo de Pontuação)
    if (showsInMenu(user, 'juiz') && (activeEvent?.has_scores !== false)) {
      items.push({
        path: AREAS.juiz.path,
        label: "Juiz",
        icon: <Gavel className="h-5 w-5" />,
        tooltip: "Juiz"
      });
    }

    // 9. Administração (Administration) - for admins only
    if (showsInMenu(user, 'administracao')) {
      items.push({
        path: AREAS.administracao.path,
        label: "Administração",
        icon: <Settings2 className="h-5 w-5" />,
        tooltip: "Administração"
      });
    }

    // 10. Master - for master users only
    if (showsInMenu(user, 'master')) {
      items.push({
        path: AREAS.master.path,
        label: "Master",
        icon: <Crown className="h-5 w-5" />,
        tooltip: "Gestão Master"
      });
    }

    // 11. Perfil (Athlete Profile) - BEFORE action items
    items.push({
      path: "/athlete-profile",
      label: "Perfil",
      icon: <User className="h-5 w-5" />,
      tooltip: "Perfil do Usuário"
    });

    // 12. Trocar Evento
    items.push({
      path: "#",
      label: "Trocar Evento",
      icon: <CalendarIcon className="h-5 w-5" />,
      tooltip: "Trocar Evento",
      isAction: true,
      action: () => navigate(EVENT_SELECTION_ROUTE)
    });

    // 13. Sair (Logout)
    items.push({
      path: "#",
      label: "Sair",
      icon: <LogOut className="h-5 w-5" />,
      tooltip: "Sair",
      isAction: true,
      action: onLogout,
      danger: true
    });

    return items;
  }, [hasPersonalDashboard, personalLabel, unreadCount, user, navigate, onLogout, activeEvent, hasScoresPage, hasDependents]);

  return menuItems;
};
