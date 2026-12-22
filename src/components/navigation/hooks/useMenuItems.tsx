
import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNavigation } from '@/hooks/useNavigation';
import { AREAS, hasRole, showsInMenu } from '@/lib/access/roles';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { User, Users, Calendar, Gavel, Settings2, ClipboardList, Calendar as CalendarIcon, BookOpen, LogOut, UserCheck, Bell, Crown, LayoutDashboard } from 'lucide-react';
import { MenuItem } from '../types';

export const useMenuItems = (onLogout: () => void) => {
  const navigate = useNavigate();
  const { user } = useNavigation();
  const { setCurrentEventId } = useAuth();
  const { activeEvent } = useActiveEvent();

  // Atleta, responsável (PGR) e quem ainda não tem papel usam o mesmo painel
  const hasPersonalDashboard = hasRole(user, 'atleta', 'publico') || user?.papeis?.length === 0;

  const handleEventSwitch = () => {
    setCurrentEventId(null);
    navigate('/event-selection', { replace: true });
  };

  // Memoize menu items to prevent recalculation on every render
  const menuItems: MenuItem[] = useMemo(() => {
    const items: MenuItem[] = [];

    // Add items in the same order as the mobile menu

    // 1. Meu Dashboard
    if (hasPersonalDashboard) {
      items.push({
        path: "/athlete-dashboard",
        label: "Dashboard",
        icon: <LayoutDashboard className="h-5 w-5" />,
        tooltip: "Dashboard"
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
      tooltip: "Notificações"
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
      action: handleEventSwitch
    });

    // 13. Sair (Logout)
    items.push({
      path: "#",
      label: "Sair",
      icon: <LogOut className="h-5 w-5" />,
      tooltip: "Sair",
      isAction: true,
      action: onLogout,
      className: "text-red-300 hover:text-red-100 hover:bg-red-500/20"
    });

    return items;
  }, [hasPersonalDashboard, user, onLogout, activeEvent]);

  return menuItems;
};
