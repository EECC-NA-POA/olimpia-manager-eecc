import { Outlet } from 'react-router-dom';
import { useNavigation } from '@/hooks/useNavigation';
import { useAuth } from '@/contexts/AuthContext';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './navigation/AppSidebar';
import { MobileHeader } from './navigation/MobileHeader';

/** Moldura das telas logadas. Só mostra a tela depois de saber os papéis da pessoa no evento. */
export function MainNavigation() {
  useNavigation();
  const { isProfileLoading, profileError, reloadProfile } = useAuth();

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-olimpics-background">
        <AppSidebar />
        <SidebarInset className="flex-1 w-full min-w-0">
          <MobileHeader />
          {/* Botão de colapsar/expandir sidebar — visível apenas no desktop */}
          <div className="hidden md:flex items-center h-12 px-4 border-b border-border/40 sticky top-0 bg-background/95 backdrop-blur z-10">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
          </div>
          <div className="main-navigation-content">
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-24 md:py-6">
              {!isProfileLoading ? (
                <Outlet />
              ) : profileError ? (
                <ErrorState onRetry={reloadProfile} message="Não foi possível carregar os seus dados" />
              ) : (
                <LoadingState />
              )}
            </main>
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
