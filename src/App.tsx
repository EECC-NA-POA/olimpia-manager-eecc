import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { SessionTimeoutProvider } from "@/components/providers/SessionTimeoutProvider";
import { GlobalHeader } from "@/components/GlobalHeader";
import { Footer } from "@/components/Footer";
import { MainNavigation } from "@/components/MainNavigation";
import ErrorBoundary from "@/components/ErrorBoundary";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RedirectIfLoggedIn } from "@/components/auth/RedirectIfLoggedIn";
import { FloatingNotificationIcon } from "@/components/notifications/FloatingNotificationIcon";
import { toast } from "sonner";
import { isNativePlatform } from "@/utils/platform";
import MobileApp from "@/mobile/MobileApp";

import Index from "./pages/Index";
import OlimpiadasNacionais from "./pages/OlimpiadasNacionais";
import TorneioConcordia from "./pages/TorneioConcordia";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AthleteDashboard from "./pages/AthleteDashboard";
import EventSelectionPage from "./pages/EventSelectionPage";
import EventDetailsPage from "./pages/EventDetailsPage";
import PublicEventPage from "./pages/PublicEventPage";
import EventsLandingPage from "./pages/EventsLandingPage";
import JudgeDashboard from "./pages/JudgeDashboard";
import Administration from "./pages/Administration";
import Master from "./pages/Master";
import EventRegulations from "./pages/EventRegulations";
import Cronograma from "./pages/Cronograma";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import RejectedAccess from "./pages/RejectedAccess";
import AthleteProfile from "./pages/AthleteProfile";
import Notifications from "./pages/Notifications";
import Scores from "./pages/Scores";
import NotFound from "./pages/NotFound";
import OrganizerDashboard from "@/components/OrganizerDashboard";
import DelegationDashboard from "@/components/DelegationDashboard";
import AthleteRegistrations from "@/components/AthleteRegistrations";

// Import Filosofo Monitor component
import MonitorDashboard from "@/components/monitor/MonitorDashboard";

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
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen flex flex-col">
      <GlobalHeader />
      <main className="flex-1">
        <ErrorBoundary resetKey={pathname}>
          <Routes>
            {/* Públicas: ao incluir uma aqui, incluir também em constants/routes.ts */}
            <Route path="/" element={<Index />} />
            <Route path="/olimpiadas-nacionais" element={<OlimpiadasNacionais />} />
            <Route path="/torneio-concordia" element={<TorneioConcordia />} />
            <Route path="/login" element={<RedirectIfLoggedIn><Login /></RedirectIfLoggedIn>} />
            <Route path="/events" element={<EventsLandingPage />} />
            <Route path="/event/:slug" element={<PublicEventPage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/verificar-email" element={<VerifyEmail />} />
            <Route path="/acesso-negado" element={<RejectedAccess />} />

            {/* Com login, sem menu */}
            <Route path="/events/:eventId" element={<RequireAuth><EventDetailsPage /></RequireAuth>} />
            <Route path="/event-selection" element={<RequireAuth><EventSelectionPage /></RequireAuth>} />

            {/* Com login e menu */}
            <Route element={<RequireAuth><MainNavigation /></RequireAuth>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/athlete-dashboard" element={<AthleteDashboard />} />
              <Route path="/athlete-profile" element={<AthleteProfile />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/regulamento" element={<EventRegulations />} />
              <Route path="/cronograma" element={<Cronograma />} />
              <Route path="/scores" element={<Scores />} />
              <Route path="/minhas-inscricoes" element={<AthleteRegistrations />} />

              {/* Com papel restrito: cada tela se protege com <RequireArea> */}
              <Route path="/organizador" element={<OrganizerDashboard />} />
              <Route path="/delegacao" element={<DelegationDashboard />} />
              <Route path="/monitor" element={<MonitorDashboard />} />
              <Route path="/judge-dashboard" element={<JudgeDashboard />} />
              <Route path="/administration" element={<Administration />} />
              <Route path="/master" element={<Master />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <Footer />

      {/* Floating notification icon - only shows when there are unread notifications */}
      <FloatingNotificationIcon />
    </div>
  );
}

function App() {
  console.log('🚀 App component rendering...');

  let isMobile = false;
  try {
    isMobile = isNativePlatform();
    console.log('📱 Platform detection:', {
      isMobile,
      platform: typeof window !== 'undefined' ? window.navigator.userAgent : 'unknown'
    });
  } catch (error) {
    console.error('❌ Error detecting platform:', error);
    isMobile = false;
  }

  console.log('🎯 Rendering', isMobile ? 'MobileApp' : 'WebApp');

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AuthProvider>
              <SessionTimeoutProvider>
                {isMobile ? <MobileApp /> : <AppContent />}
              </SessionTimeoutProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
