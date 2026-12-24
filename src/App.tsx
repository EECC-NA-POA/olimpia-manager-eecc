import { Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache, onlineManager } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { SessionTimeoutProvider } from "@/components/providers/SessionTimeoutProvider";
import { GlobalHeader } from "@/components/GlobalHeader";
import { Footer } from "@/components/Footer";
import ErrorBoundary from "@/components/ErrorBoundary";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RedirectIfLoggedIn } from "@/components/auth/RedirectIfLoggedIn";
import { LoadingState } from "@/components/dashboard/components/LoadingState";
import { EventsHome } from "@/components/public-events/EventsHome";
import { isPublicPath, QUESTIONS_ROUTE } from "@/constants/routes";
import { getHomePath } from "@/lib/access/roles";
import { useAuth } from "@/contexts/AuthContext";
import { ScrollToTop } from "@/components/ScrollToTop";
import { toast } from "sonner";

import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import PublicEventPage from "./pages/PublicEventPage";
import { ForgotPasswordPage, getNextPages, getPagesAt, LoginPage, MENU_PAGES, MenuShell, PLAIN_PAGES, QuestionsPage, ResetPasswordPage } from "./pages/lazyPages";

import { isRefusal } from '@/lib/api/actionErrors';
import { useDeviceCopy } from '@/hooks/useDeviceCopy';
import { keepSite } from '@/lib/siteOffline';
import { getAuthErrorKind } from '@/lib/auth/authErrors';
import { t } from '@/i18n/t';

// Global error handler for queries and mutations
const handleQueryError = (error: any) => {
  console.error('🚨 Global query error:', error);

  const isAuthError = error?.message?.includes('JWT') ||
    error?.message?.includes('refresh_token_not_found') ||
    error?.message?.includes('token') ||
    error?.message?.includes('invalid session') ||
    error?.message?.includes('invalid_grant') ||
    error?.message?.includes('CompactDecodeError');

  if (isAuthError) {
    console.error('🔒 Authentication error detected in query');
    // Don't show toast here - let the AuthProvider handle it
  }
};

// A biblioteca supõe que há internet ao abrir. Sem isto, a página aberta sem ela não busca nada quando ela volta.
if (!navigator.onLine) onlineManager.setOnline(false);

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: handleQueryError,
  }),
  mutationCache: new MutationCache({
    onError: handleQueryError,
  }),
  defaultOptions: {
    mutations: {
      // O padrão espera a internet voltar, com a tela travada e sem aviso
      networkMode: 'always',
    },
    queries: {
      retry: (failureCount, error: any) => {
        // Não tentar novamente em erros de autenticação
        if (error?.message?.includes('JWT') ||
          error?.message?.includes('refresh_token_not_found') ||
          error?.message?.includes('token') ||
          error?.message?.includes('invalid session') ||
          error?.message?.includes('invalid_grant') ||
          error?.message?.includes('CompactDecodeError')) {
          console.error('🚫 Query failed due to authentication error - will not retry:', error);
          return false;
        }
        // Recusa da própria tela ou do banco: tentar de novo dá no mesmo
        if (isRefusal(error)) return false;
        // Sem internet, o cliente do Supabase já tentou 4 vezes: repetir aqui só atrasa o aviso
        if (getAuthErrorKind(error) === 'offline') return false;
        return failureCount < 2; // Reduzido para 2 tentativas
      },
      staleTime: 0, // sempre considera dados desatualizados — garante que refetch() e invalidateQueries funcionem
      gcTime: 5 * 60 * 1000, // 5 minutos de cache em memória
      refetchOnWindowFocus: false,
      refetchOnMount: true,
    },
  },
});

/** No mesmo lugar e com o mesmo texto do AuthProvider, que aparece antes: o círculo não pula */
const OPENING = <div className="flex min-h-screen flex-col justify-center"><LoadingState text={t('Abrindo...')} /></div>;

const PRELOAD_DELAY_MS = 2_000;

function AppContent() {
  const { pathname, search, hash } = useLocation();
  const { user, isProfileLoading } = useAuth();
  const isCopyReady = useDeviceCopy();

  useEffect(() => {
    // /dashboard é só passagem: com os papéis já dá para saber qual é a tela da pessoa
    const isPassing = pathname === '/dashboard' && user && !isProfileLoading;
    getPagesAt(isPassing ? getHomePath(user) : pathname).forEach(page => page.preload());
  }, [user, isProfileLoading, pathname]);

  // Depois da tela aberta e uma por vez, para não disputar a internet com ela
  useEffect(() => {
    if (user && isProfileLoading) return;
    let isActive = true;
    const timer = setTimeout(async () => {
      for (const page of getNextPages(user, pathname)) {
        if (isActive) await page.preload();
      }
      if (isActive) keepSite(user);
    }, PRELOAD_DELAY_MS);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [user, isProfileLoading, pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <GlobalHeader />
      <main className="flex-1">
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={OPENING}>
            {!isCopyReady ? OPENING : <Routes>
              {/* Públicas: ao incluir uma aqui, incluir também em constants/routes.ts */}
              <Route path="/" element={<Index />} />
              {/* Divulgação de eventos de 2025: o endereço ainda circula */}
              <Route path="/olimpiadas-nacionais" element={<Navigate to="/events" replace />} />
              <Route path="/torneio-concordia" element={<Navigate to="/events" replace />} />
              <Route path="/login" element={<RedirectIfLoggedIn><LoginPage /></RedirectIfLoggedIn>} />
              <Route path="/events" element={<EventsHome />} />
              <Route path="/event/:slug" element={<PublicEventPage />} />
              <Route path={QUESTIONS_ROUTE} element={<QuestionsPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
              {/* Endereços de e-mails antigos: o que veio neles é lido em /login */}
              {['/verify-email', '/verificar-email', '/acesso-negado'].map(path => (
                <Route key={path} path={path} element={<Navigate to={{ pathname: '/login', search, hash }} replace />} />
              ))}

              {/* Com login. As telas estão em pages/lazyPages.ts */}
              {PLAIN_PAGES.map(({ path, Page }) => <Route key={path} path={path} element={<RequireAuth><Page /></RequireAuth>} />)}

              <Route element={<RequireAuth><MenuShell /></RequireAuth>}>
                {MENU_PAGES.map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
                <Route path="/minhas-inscricoes" element={<Navigate to="/athlete-dashboard" replace />} />
              </Route>

              {/* Quem já entrou continua com o menu em volta */}
              <Route element={user ? <MenuShell /> : <Outlet />}>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>}
          </Suspense>
        </ErrorBoundary>
      </main>
      {/* As telas com menu têm o rodapé dentro da moldura */}
      {isPublicPath(pathname) && <Footer />}
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <BrowserRouter>
            <AuthProvider>
              <SessionTimeoutProvider>
                <AppContent />
              </SessionTimeoutProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
