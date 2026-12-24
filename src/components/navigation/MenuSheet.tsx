import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowLeftRight, CircleHelp, CircleUserRound, LogOut, Smartphone } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { EVENT_SELECTION_ROUTE, QUESTIONS_ROUTE } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { InstallApp } from './InstallApp';
import { LanguagePicker } from './LanguagePicker';
import { FOCUS_RING, SheetLink, UnreadBadge } from './parts';
import { useLogout } from './useLogout';
import type { TaskMenu } from './useTaskMenu';
import { t } from '@/i18n/t';

/** Folha cheia do celular com tudo o que a pessoa pode fazer. `children`: a barra de baixo, no mesmo lugar de sempre. */
export function MenuSheet({ menu: { eventName, groups, current, isLoading }, children }: { menu: TaskMenu; children: ReactNode }) {
  const { pathname } = useLocation();
  const { logout, question } = useLogout();

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className="fixed inset-0 z-50 flex flex-col bg-olimpics-cream duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-bottom-10 data-[state=open]:fade-in-0 motion-reduce:!animate-none focus:outline-none"
      >
        <DialogTitle className="sr-only">{t('Menu')}</DialogTitle>
        {question}
        <div className="flex min-h-16 items-center gap-3 bg-olimpics-green-deep py-1.5 pl-4 pr-2 text-white sm:px-6">
          <p className="line-clamp-3 min-w-0 flex-1 font-display text-lg font-semibold leading-[1.1]">{eventName}</p>
          <SheetLink to={EVENT_SELECTION_ROUTE} className="flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[0.9375rem] font-medium leading-tight hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
            <ArrowLeftRight className="h-5 w-5 shrink-0" />
            <span className="max-sm:w-[4.5rem]">{t('Trocar de evento')}</span>
          </SheetLink>
        </div>

        <nav aria-label={t('Menu')} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 pt-1 sm:px-6">
          <div className="mx-auto max-w-4xl">
            {isLoading && <LoadingState />}
            {groups.map(({ title, tasks }) => (
              <section key={title} className="pt-3">
                <h2 className="mb-1.5 pl-1 font-display text-xl font-semibold leading-none text-olimpics-green-deep">{title}</h2>
                <ul className={GRID}>
                  {tasks.map(({ id, label, icon: Icon, to, badge }) => (
                    <li key={id} className="flex">
                      <SheetLink to={to} aria-current={id === current?.id ? 'page' : undefined} className={TILE}>
                        <Icon className="shrink-0" />
                        <span className="min-w-0 hyphens-auto break-words">{label}</span>
                        <UnreadBadge count={badge} className="absolute -right-1 -top-1" />
                      </SheetLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div className={cn(GRID, 'mt-4 border-t border-olimpics-green-deep/15 pt-4')}>
              <SheetLink to="/athlete-profile" aria-current={pathname === '/athlete-profile' ? 'page' : undefined} className={TILE}>
                <CircleUserRound className="shrink-0" />
                {t('Meu perfil')}
              </SheetLink>
              <InstallApp>
                {install => (
                  <button type="button" onClick={install} className={TILE}>
                    <Smartphone className="shrink-0" />
                    {t('Instalar no celular')}
                  </button>
                )}
              </InstallApp>
              <SheetLink to={QUESTIONS_ROUTE} className={TILE}>
                <CircleHelp className="shrink-0" />
                {t('Perguntas frequentes')}
              </SheetLink>
              <button type="button" onClick={logout} className={cn(TILE, 'text-red-700 [&:not([aria-current])_svg]:text-red-700')}>
                <LogOut className="shrink-0" />
                {t('Sair')}
              </button>
            </div>
            <LanguagePicker className="mt-3 pl-1" />
          </div>
        </nav>

        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

const GRID = 'grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2 md:grid-cols-4';

const TILE = cn(
  'relative flex min-h-12 w-full items-center gap-2 rounded-xl bg-white py-1.5 pl-2.5 pr-1.5 text-left text-[0.9375rem] font-semibold leading-[1.15] text-gray-900 shadow-[0_1px_2px_rgba(18,64,42,0.12)] transition-colors active:bg-accent min-[390px]:text-base',
  'aria-[current=page]:bg-olimpics-green-deep aria-[current=page]:text-white [&:not([aria-current])_svg]:text-primary [&_svg]:h-5 [&_svg]:w-5',
  FOCUS_RING
);
