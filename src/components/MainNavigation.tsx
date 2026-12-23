import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@/hooks/useNavigation';
import ErrorBoundary from './ErrorBoundary';
import { Footer } from './Footer';
import { BottomBar } from './navigation/BottomBar';
import { PageActionsProvider, PageHeader } from './navigation/PageHeader';
import { Sidebar } from './navigation/Sidebar';
import { TopBar } from './navigation/TopBar';
import { useTaskMenu } from './navigation/useTaskMenu';

const SITE_TITLE = 'Olímpia Manager';
const CONTENT_ID = 'conteudo';

/** Moldura das telas logadas. Só mostra a tela depois de saber os papéis da pessoa no evento. */
export function MainNavigation() {
  useNavigation();
  const { isProfileLoading, profileError, reloadProfile } = useAuth();
  const { pathname, search } = useLocation();
  const menu = useTaskMenu();
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    document.title = `${menu.title} | ${SITE_TITLE}`;
    return () => { document.title = SITE_TITLE; };
  }, [menu.title]);

  return (
    <div className="flex min-h-screen bg-white">
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only z-50 rounded-lg bg-olimpics-green-deep px-5 py-3 text-base font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>
      <p role="status" className="sr-only">{menu.title}</p>
      <Sidebar menu={menu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar menu={menu} />
        <div id={CONTENT_ID} tabIndex={-1} className="mx-auto w-full max-w-[90rem] flex-1 px-4 pb-28 pt-4 outline-none sm:px-6 lg:px-8 lg:pb-12 lg:pt-9 xl:px-10">
          {!menu.isDetail && <PageHeader menu={menu} actionsRef={setActionsSlot} />}
          {!isProfileLoading ? (
            <PageActionsProvider value={actionsSlot}>
              {/* Se uma seção quebrar, o menu continua para a pessoa ir a outra */}
              <ErrorBoundary resetKey={pathname + search}><Outlet /></ErrorBoundary>
            </PageActionsProvider>
          ) : profileError ? (
            <ErrorState onRetry={reloadProfile} message="Não foi possível carregar os seus dados" />
          ) : (
            <LoadingState />
          )}
        </div>
        {/* Abaixo disso o lugar é da barra do celular */}
        <div className="hidden lg:block"><Footer /></div>
        <BottomBar menu={menu} />
      </div>
    </div>
  );
}
