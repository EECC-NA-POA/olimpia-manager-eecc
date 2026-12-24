import { Suspense, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useAuth } from '@/contexts/AuthContext';
import { goBackScreens } from '@/hooks/useBackButton';
import { useNavigation } from '@/hooks/useNavigation';
import { getHomePath } from '@/lib/access/roles';
import ErrorBoundary from './ErrorBoundary';
import { Footer } from './Footer';
import { BottomBar } from './navigation/BottomBar';
import { InstallInvite } from './navigation/InstallApp';
import { type Detail, type Heading, PageHeader, PageProvider } from './navigation/PageHeader';
import { Sidebar } from './navigation/Sidebar';
import { TopBar } from './navigation/TopBar';
import { useTopNotice } from './navigation/TopNotice';
import { useWaitingSender } from './navigation/useWaitingSender';
import { useTaskMenu } from './navigation/useTaskMenu';
import { t } from '@/i18n/t';

const SITE_TITLE = t('Olímpia Manager');
const CONTENT_ID = 'conteudo';

/** Moldura das telas logadas. Só mostra a tela depois de saber os papéis da pessoa no evento. */
export default function MainNavigation() {
  useNavigation();
  const { user, isProfileLoading, profileError, reloadProfile } = useAuth();
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const menu = useTaskMenu();
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const page = useMemo(() => ({ actionsSlot, barSlot, setDetail }), [actionsSlot, barSlot]);

  const backToList = () => state?.fromList ? goBackScreens() : navigate(menu.listUrl!, { replace: true });
  const { notice, sender } = useWaitingSender();
  const status = useTopNotice(notice);
  const heading: Heading = {
    status,
    title: detail?.title ?? menu.title,
    back: detail || menu.isInnerPath ? { label: detail?.title && !detail.isStep ? menu.title : undefined, onClick: detail?.onBack ?? backToList, disabled: detail?.isBackDisabled } : undefined,
  };
  const { title } = heading;

  useEffect(() => {
    document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
    return () => { document.title = SITE_TITLE; };
  }, [title]);

  return (
    <div className="flex min-h-screen bg-white">
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only z-50 rounded-lg bg-olimpics-green-deep px-5 py-3 text-base font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t('Pular para o conteúdo')}
      </a>
      <p role="status" className="sr-only">{title}</p>
      <Sidebar menu={menu} />
      {sender}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar menu={menu} {...heading} title={title ?? SITE_TITLE} actionsRef={setBarSlot} />
        <div id={CONTENT_ID} tabIndex={-1} className="mx-auto w-full max-w-[90rem] flex-1 px-4 pb-28 pt-4 outline-none sm:px-6 lg:px-8 lg:pb-12 lg:pt-9 xl:px-10">
          {title
            ? <PageHeader menu={menu} {...heading} actionsRef={setActionsSlot} />
            : <h1 className="sr-only max-lg:hidden">{SITE_TITLE}</h1>}
          {!isProfileLoading ? (
            <PageProvider value={page}>
              {/* Se uma tela quebrar, o menu continua. O que ela tinha buscado pode ser a causa: tentar de novo busca outra vez. */}
              <ErrorBoundary resetKey={pathname + search} onRetry={() => queryClient.removeQueries({ type: 'inactive' })}>
                <Suspense fallback={<LoadingState />}>
                  <Outlet />
                  {pathname === getHomePath(user) && !search && <InstallInvite />}
                </Suspense>
              </ErrorBoundary>
            </PageProvider>
          ) : profileError ? (
            <ErrorState onRetry={reloadProfile} message={t('Não foi possível carregar os seus dados')} />
          ) : (
            <LoadingState />
          )}
        </div>
        {/* Abaixo disso o lugar é da barra do celular */}
        <div className="hidden lg:block print:hidden"><Footer /></div>
        <BottomBar menu={menu} />
      </div>
    </div>
  );
}
