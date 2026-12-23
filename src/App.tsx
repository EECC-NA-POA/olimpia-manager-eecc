import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { SessionTimeoutProvider } from "@/components/providers/SessionTimeoutProvider";
import { GlobalHeader } from "@/components/GlobalHeader";
import { Footer } from "@/components/Footer";
import { MainNavigation } from "@/components/MainNavigation";
import ErrorBoundary from "@/components/ErrorBoundary";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RedirectIfLoggedIn } from "@/components/auth/RedirectIfLoggedIn";
import { EventsHome } from "@/components/public-events/EventsHome";
import { CREATE_EVENT_ROUTE, isPublicPath } from "@/constants/routes";
import { useAuth } from "@/contexts/AuthContext";
import { RANKING_PATH } from "@/components/ranking/rankingPath";
import { AREAS } from "@/lib/access/roles";
import { ScrollToTop } from "@/components/ScrollToTop";
import { toast } from "sonner";

import Index from "./pages/Index";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AthleteDashboard from "./pages/AthleteDashboard";
import CreateEvent from "./pages/CreateEvent";
import EventSelectionPage from "./pages/EventSelectionPage";
import EventDetailsPage from "./pages/EventDetailsPage";
import PublicEventPage from "./pages/PublicEventPage";
import JudgeDashboard from "./pages/JudgeDashboard";
import Administration from "./pages/Administration";
import Master from "./pages/Master";
import EventRegulations from "./pages/EventRegulations";
import Cronograma from "./pages/Cronograma";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AthleteProfile from "./pages/AthleteProfile";
import DependentRegistration from "./pages/DependentRegistration";
import Notifications from "./pages/Notifications";
import Scores from "./pages/Scores";
import NotFound from "./pages/NotFound";
import PlanPage from "./pages/PlanPage";
import RankingPage from "./pages/RankingPage";
import OrganizerDashboard from "@/components/OrganizerDashboard";
import DelegationDashboard from "@/components/DelegationDashboard";

// Import Filosofo Monitor component
import MonitorDashboard from "@/components/monitor/MonitorDashboard";

import { ActionError } from '@/lib/api/actionErrors';
import { getAuthErrorKind } from '@/lib/auth/authErrors';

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
        // Recusa que a própria tela identificou: tentar de novo dá no mesmo
        if (error instanceof ActionError) return false;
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

function AppContent() {
  const { pathname, search, hash } = useLocation();
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <GlobalHeader />
      <main className="flex-1">
        <ErrorBoundary resetKey={pathname}>
          <Routes>
            {/* Públicas: ao incluir uma aqui, incluir também em constants/routes.ts */}
            <Route path="/" element={<Index />} />
            {/* Divulgação de eventos de 2025: o endereço ainda circula */}
            <Route path="/olimpiadas-nacionais" element={<Navigate to="/events" replace />} />
            <Route path="/torneio-concordia" element={<Navigate to="/events" replace />} />
            <Route path="/login" element={<RedirectIfLoggedIn><Login /></RedirectIfLoggedIn>} />
            <Route path="/events" element={<EventsHome />} />
            <Route path="/event/:slug" element={<PublicEventPage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            {/* Endereços de e-mails antigos: o que veio neles é lido em /login */}
            {['/verify-email', '/verificar-email', '/acesso-negado'].map(path => (
              <Route key={path} path={path} element={<Navigate to={{ pathname: '/login', search, hash }} replace />} />
            ))}

            {/* Com login, sem menu */}
            <Route path="/events/:eventId" element={<RequireAuth><EventDetailsPage /></RequireAuth>} />
            <Route path="/event-selection" element={<RequireAuth><EventSelectionPage /></RequireAuth>} />
            <Route path={CREATE_EVENT_ROUTE} element={<RequireAuth><CreateEvent /></RequireAuth>} />

            {/* Com login e menu */}
            <Route element={<RequireAuth><MainNavigation /></RequireAuth>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/athlete-dashboard" element={<AthleteDashboard />} />
              <Route path="/athlete-profile" element={<AthleteProfile />} />
              <Route path="/cadastrar-dependente" element={<DependentRegistration />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/regulamento" element={<EventRegulations />} />
              <Route path="/cronograma" element={<Cronograma />} />
              <Route path="/scores" element={<Scores />} />
              <Route path="/minhas-inscricoes" element={<Navigate to="/athlete-dashboard" replace />} />

              {/* Com papel restrito: cada tela se protege com <RequireArea> */}
              <Route path="/organizador" element={<OrganizerDashboard />} />
              <Route path={AREAS.provas.path} element={<PlanPage />} />
              <Route path={`${AREAS.provas.path}/:modalityId`} element={<PlanPage />} />
              <Route path={RANKING_PATH} element={<RankingPage />} />
              <Route path={`${RANKING_PATH}/:modalityId`} element={<RankingPage />} />
              <Route path="/delegacao" element={<DelegationDashboard />} />
              <Route path="/monitor" element={<MonitorDashboard />} />
              <Route path="/judge-dashboard" element={<JudgeDashboard />} />
              <Route path="/administration" element={<Administration />} />
              <Route path="/master" element={<Master />} />
            </Route>

            {/* Quem já entrou continua com o menu em volta */}
            <Route element={user ? <MainNavigation /> : <Outlet />}>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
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
