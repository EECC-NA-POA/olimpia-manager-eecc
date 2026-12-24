import type { LucideIcon } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { useDependents } from '@/hooks/useDependents';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUnreadNotificationsCount } from '@/hooks/useUnreadNotificationsCount';
import { canAccessArea, getHomePath, hasRole, showsInMenu } from '@/lib/access/roles';
import { BAR_TASKS, BRANCH_PARAM, findPlace, findTask, getPlaceUrl, type Need, type Place, type Task, TASK_GROUPS } from './tasks';
import { t } from '@/i18n/t';

/** Tarefa que a pessoa pode abrir. `views`: os lugares em que ela abre, um por nome. */
export interface MenuTask extends Omit<Task, 'places'> {
  to: string;
  views: { label?: string; to: string; isCurrent: boolean }[];
  badge: number;
}

export interface MenuGroup {
  title: string;
  icon: LucideIcon;
  tasks: MenuTask[];
}

const ATHLETE_HOME = '/athlete-dashboard';

/** Telas com menu que não são uma tarefa do evento */
const OTHER_TITLES: Record<string, string> = {
  '/athlete-profile': t('Meu perfil'),
  '/cadastrar-dependente': t('Inscrever criança'),
};

/** O menu da pessoa, conforme os papéis dela e os módulos do evento, e onde ela está agora */
export function useTaskMenu() {
  const { pathname, search } = useLocation();
  const { user, currentEventId, isProfileLoading, profileError } = useAuth();
  const { activeEvent } = useActiveEvent();
  const unreadCount = useUnreadNotificationsCount();
  const isAthlete = hasRole(user, 'atleta');
  const { data: dependents } = useDependents(isAthlete || hasRole(user, 'publico') ? user?.id : undefined, currentEventId);
  const { data: monitorEvent } = useReadOnlyEvent(hasRole(user, 'monitor') ? user?.id : undefined, currentEventId);

  const met: Record<Need, boolean> = {
    scores: activeEvent?.has_scores !== false,
    attendance: activeEvent?.has_attendance !== false,
    openEvent: !!monitorEvent && !monitorEvent.isReadOnly,
    // Atleta, responsável e quem ainda não tem papel usam o mesmo painel
    ownDashboard: hasRole(user, 'atleta', 'publico') || user?.papeis?.length === 0,
    ownResults: isAthlete || !!dependents?.length,
    representatives: hasRole(user, 'delegacao', 'organizador', 'admin'),
  };

  const place = findPlace(pathname, search);
  const homePath = getHomePath(user);
  const home = findPlace(homePath);
  const branchId = new URLSearchParams(search).get(BRANCH_PARAM);
  const isDenied = !isProfileLoading && !!place?.area && !canAccessArea(user, place.area);

  const canOpen = ({ area, needs = [] }: Place) => {
    // Quem já está na área, mesmo aberta pelo endereço, anda por todas as seções dela: o módulo desligado só a tira do menu
    const isHere = !!area && area === place?.area && !isDenied;
    return (!area || isHere || showsInMenu(user, area))
      && needs.every(need => met[need] || (isHere && (need === 'scores' || need === 'attendance')));
  };

  const getUrl = (target: Place) => getPlaceUrl(target, target.area && target.area === place?.area ? branchId : null);

  const getMenuTask = (task: Task): MenuTask[] => {
    const places = task.places.filter(canOpen).filter(({ label }, index, all) => all.findIndex(other => other.label === label) === index);
    if (places.length === 0) return [];
    // Quem está vendo só a própria delegação continua nela ao mudar de tarefa
    const target = places.find(({ area }) => area === 'delegacao' && place?.area === 'delegacao') ?? places[0];
    return [{
      ...task,
      label: task.id === 'inicio' && homePath !== ATHLETE_HOME ? t('Minha inscrição') : task.label,
      to: getUrl(target),
      views: places.map(view => ({ label: view.label, to: getUrl(view), isCurrent: view === place })),
      badge: task.id === 'notificacoes' ? unreadCount : 0,
    }];
  };

  // Antes de saber os papéis, o menu mudaria de tamanho na frente da pessoa
  const groups: MenuGroup[] = isProfileLoading ? [] : TASK_GROUPS
    .map(group => ({ ...group, tasks: group.tasks.flatMap(getMenuTask) }))
    .filter(({ tasks }) => tasks.length > 0);
  const homeId = findTask(home)?.id;
  const hasHome = ({ tasks }: MenuGroup) => tasks.some(({ id }) => id === homeId);
  // O grupo da tela inicial da pessoa vem primeiro: as provas do juiz, as chamadas do monitor
  groups.sort((a, b) => Number(hasHome(b)) - Number(hasHome(a)));

  const here = findTask(place);
  const tasks = groups.flatMap(group => group.tasks);
  const bar = [homeId, ...BAR_TASKS].map(id => tasks.find(task => task.id === id)).filter(task => !!task);
  const current = tasks.find(({ id }) => id === here?.id);

  return {
    /** Ainda não se sabe o que a pessoa pode abrir */
    isLoading: isProfileLoading && !profileError,
    // O traço fica na linha de cima quando o nome quebra
    eventName: activeEvent?.nome.replace(/ - /g, '\u00a0- '),
    groups,
    bar: [...new Set(bar)].slice(0, 3),
    current,
    /** Sem título quando a pessoa não tem acesso: a tela só mostra o aviso */
    title: isDenied ? undefined : current?.label ?? here?.label ?? OTHER_TITLES[pathname],
    canRefresh: !isDenied && (place?.area === 'organizador' || place?.area === 'delegacao'),
    /** Lista de onde saiu a tela de dentro (`/rota/123`, uma chamada aberta) */
    listUrl: place && getUrl(place),
    isInnerPath: !isDenied && !!place && pathname !== place.path,
    unreadCount,
  };
}

export type TaskMenu = ReturnType<typeof useTaskMenu>;
