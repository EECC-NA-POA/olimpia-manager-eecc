import { matchPath } from 'react-router-dom';
import { RANKING_PATH } from '@/components/ranking/rankingPath';
import { CREATE_EVENT_ROUTE, EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { AREAS, type RestrictedArea, showsInMenu } from '@/lib/access/roles';
import { lazyPage } from '@/lib/lazyPage';
import type { AuthUser } from '@/types/auth';

/** Moldura das telas logadas: menu, cabeçalho e barra do celular */
export const MenuShell = lazyPage(() => import('@/components/MainNavigation'));
export const LoginPage = lazyPage(() => import('./Login'));
export const ForgotPasswordPage = lazyPage(() => import('./ForgotPassword'));
export const ResetPasswordPage = lazyPage(() => import('./ResetPassword'));
export const QuestionsPage = lazyPage(() => import('./Questions'));

interface AppPage {
  path: string;
  Page: ReturnType<typeof lazyPage>;
  /** Só para alguns papéis. A tela também se protege, com <RequireArea>. */
  area?: RestrictedArea;
}

/** Com login, sem menu */
export const PLAIN_PAGES: AppPage[] = [
  { path: '/events/:eventId', Page: lazyPage(() => import('./EventDetailsPage')) },
  { path: EVENT_SELECTION_ROUTE, Page: lazyPage(() => import('./EventSelectionPage')) },
  { path: CREATE_EVENT_ROUTE, Page: lazyPage(() => import('./CreateEvent')) },
];

/** Com login e menu */
export const MENU_PAGES: AppPage[] = [
  { path: '/dashboard', Page: lazyPage(() => import('./Dashboard')) },
  { path: '/athlete-dashboard', Page: lazyPage(() => import('./AthleteDashboard')) },
  { path: '/athlete-profile', Page: lazyPage(() => import('./AthleteProfile')) },
  { path: '/cadastrar-dependente', Page: lazyPage(() => import('./DependentRegistration')) },
  { path: '/notifications', Page: lazyPage(() => import('./Notifications')) },
  { path: '/regulamento', Page: lazyPage(() => import('./EventRegulations')) },
  { path: '/cronograma', Page: lazyPage(() => import('./Cronograma')) },
  { path: '/scores', Page: lazyPage(() => import('./Scores')) },
  { path: AREAS.organizador.path, area: 'organizador', Page: lazyPage(() => import('@/components/OrganizerDashboard')) },
  { path: `${AREAS.provas.path}/:modalityId?`, area: 'provas', Page: lazyPage(() => import('./PlanPage')) },
  { path: `${RANKING_PATH}/:modalityId?`, area: 'provas', Page: lazyPage(() => import('./RankingPage')) },
  { path: AREAS.delegacao.path, area: 'delegacao', Page: lazyPage(() => import('@/components/DelegationDashboard')) },
  { path: AREAS.monitor.path, area: 'monitor', Page: lazyPage(() => import('@/components/monitor/MonitorDashboard')) },
  { path: AREAS.juiz.path, area: 'juiz', Page: lazyPage(() => import('./JudgeDashboard')) },
  { path: AREAS.administracao.path, area: 'administracao', Page: lazyPage(() => import('./Administration')) },
  { path: AREAS.master.path, area: 'master', Page: lazyPage(() => import('./Master')) },
];

/** O que forma a tela deste endereço, para baixar tudo de uma vez: a tela não espera o menu nem os dados da pessoa */
export function getPagesAt(pathname: string) {
  const isHere = ({ path }: AppPage) => matchPath(path, pathname);
  const inMenu = MENU_PAGES.find(isHere);
  const page = inMenu ?? PLAIN_PAGES.find(isHere);
  return [...(inMenu ? [MenuShell] : []), ...(page ? [page.Page] : [])];
}

/** O que a pessoa pode abrir a seguir. Baixar antes evita espera, e deixa o juiz trabalhar sem internet. */
export function getNextPages(user: AuthUser | null, pathname: string) {
  if (!user && pathname !== '/login') return [LoginPage];
  const pages = [...MENU_PAGES, ...PLAIN_PAGES].filter(({ area }) => !area || showsInMenu(user, area));
  return [MenuShell, ...pages.map(({ Page }) => Page)];
}
