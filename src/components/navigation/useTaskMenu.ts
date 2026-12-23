import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { useDependents } from '@/hooks/useDependents';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUnreadNotificationsCount } from '@/hooks/useUnreadNotificationsCount';
import { canAccessArea, getHomePath, hasRole, showsInMenu } from '@/lib/access/roles';
import { BAR_TASKS, DETAIL_PARAMS, findPlace, findTask, getPlaceUrl, type Need, type Place, type Task, TASK_GROUPS } from './tasks';

/** Tarefa que a pessoa pode abrir. `views`: os lugares em que ela abre, um por nome. */
export interface MenuTask extends Omit<Task, 'places'> {
  to: string;
  views: Place[];
  badge: number;
}

export interface MenuGroup {
  title: string;
  tasks: MenuTask[];
}

const ATHLETE_HOME = '/athlete-dashboard';

/** Telas com menu que não são uma tarefa do evento */
const OTHER_TITLES: Record<string, string> = {
  '/athlete-profile': 'Meu perfil',
  '/cadastrar-dependente': 'Cadastrar dependente',
};

/** O menu da pessoa, conforme os papéis dela e os módulos do evento, e onde ela está agora */
export function useTaskMenu() {
  const { pathname, search } = useLocation();
  const { user, currentEventId, isProfileLoading } = useAuth();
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

  // Quem abriu pelo endereço uma área que não está no próprio menu ainda anda pelas seções dela
  const canOpen = ({ area, path, needs = [] }: Place) =>
    needs.every(need => met[need]) && (!area || showsInMenu(user, area) || (path === pathname && canAccessArea(user, area)));

  const getMenuTask = (task: Task): MenuTask[] => {
    const views = task.places.filter(canOpen).filter(({ label }, index, all) => all.findIndex(other => other.label === label) === index);
    if (views.length === 0) return [];
    // Quem está vendo só a própria delegação continua nela ao mudar de tarefa
    const target = views.find(({ area }) => area === 'delegacao' && place?.area === 'delegacao') ?? views[0];
    return [{
      ...task,
      label: task.id === 'inicio' && homePath !== ATHLETE_HOME ? 'Minha inscrição' : task.label,
      to: getPlaceUrl(target),
      views,
      badge: task.id === 'notificacoes' ? unreadCount : 0,
    }];
  };

  // Antes de saber os papéis, o menu mudaria de tamanho na frente da pessoa
  const groups: MenuGroup[] = isProfileLoading ? [] : TASK_GROUPS
    .map(({ title, tasks }) => ({ title, tasks: tasks.flatMap(getMenuTask) }))
    .filter(({ tasks }) => tasks.length > 0);
  const opensHome = ({ views }: MenuTask) => !!home && views.includes(home);
  // O grupo da tela inicial da pessoa vem primeiro: as notas do juiz, as chamadas do monitor
  groups.sort((a, b) => Number(b.tasks.some(opensHome)) - Number(a.tasks.some(opensHome)));

  const tasks = groups.flatMap(group => group.tasks);
  const bar = [tasks.find(opensHome), ...BAR_TASKS.map(id => tasks.find(task => task.id === id))].filter(task => !!task);
  const current = tasks.find(({ views }) => !!place && views.includes(place));

  return {
    // O traço fica na linha de cima quando o nome quebra
    eventName: activeEvent?.nome.replace(/ - /g, '\u00a0- '),
    groups,
    bar: [...new Set(bar)].slice(0, 3),
    current,
    place,
    title: current?.label ?? findTask(place)?.label ?? OTHER_TITLES[pathname] ?? 'Olímpia Manager',
    hint: current?.hint,
    canRefresh: place?.area === 'organizador' || place?.area === 'delegacao',
    isDetail: DETAIL_PARAMS.some(param => new URLSearchParams(search).has(param)),
    unreadCount,
  };
}

export type TaskMenu = ReturnType<typeof useTaskMenu>;
