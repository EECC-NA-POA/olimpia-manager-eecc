import { useState } from 'react';
import { ArrowLeftRight, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { Skeleton } from '@/components/ui/skeleton';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { getDisplayName, getInitials } from '@/lib/userDisplay';
import { cn } from '@/lib/utils';
import { FOCUS_RING } from './parts';
import { LanguagePicker } from './LanguagePicker';
import { useLogout } from './useLogout';
import { NARROW_ITEM, NarrowGroups, OpenGroups } from './SidebarGroups';
import type { TaskMenu } from './useTaskMenu';
import { t } from '@/i18n/t';

const COLLAPSED_KEY = 'olimpia_menu_recolhido';

const ON_GREEN = 'rounded-lg transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
const ON_CREAM = cn('rounded-lg text-gray-900 transition-colors hover:bg-olimpics-green-deep/10', FOCUS_RING);

/** Menu do computador */
export function Sidebar({ menu }: { menu: TaskMenu }) {
  const { user } = useAuth();
  const { logout, question } = useLogout();
  const [isNarrow, setIsNarrow] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');

  const toggle = () => {
    localStorage.setItem(COLLAPSED_KEY, isNarrow ? '0' : '1');
    setIsNarrow(!isNarrow);
  };
  const ToggleIcon = isNarrow ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = isNarrow ? t('Abrir o menu') : t('Recolher o menu');
  // Enquanto o perfil não chega, no lugar do nome viria o e-mail
  const name = user && !menu.isLoading ? getDisplayName(user) : undefined;

  return (
    <aside className={cn('sticky top-0 z-30 hidden h-dvh shrink-0 flex-col bg-olimpics-cream lg:flex print:hidden', isNarrow ? 'w-[5.75rem]' : 'w-[17.5rem]')}>
      <div className={cn('bg-olimpics-green-deep pb-2 pt-2.5 text-white', isNarrow ? 'px-1.5' : 'px-3')}>
        <div className={cn('flex items-center gap-2', isNarrow ? 'flex-col' : 'pl-1')}>
          <img src={eeccLogo} alt="" className="h-9 w-9 rounded-lg bg-white object-contain p-1" />
          {!isNarrow && <p className="min-w-0 flex-1 text-sm font-semibold">{t('Olímpia Manager')}</p>}
          <button
            type="button"
            title={toggleLabel}
            aria-label={toggleLabel}
            onClick={toggle}
            className={cn('flex h-[max(2.25rem,var(--tap))] w-[max(2.25rem,var(--tap))] items-center justify-center', ON_GREEN)}
          >
            <ToggleIcon className="h-5 w-5" />
          </button>
        </div>
        {!isNarrow && (
          <p title={menu.eventName} className="line-clamp-3 min-h-[1.875rem] text-pretty px-1 pt-2 font-display text-xl font-semibold leading-[1.1]">{menu.eventName}</p>
        )}
        <Link
          to={EVENT_SELECTION_ROUTE}
          title={isNarrow ? menu.eventName : undefined}
          className={cn(ON_GREEN, isNarrow ? NARROW_ITEM : 'mt-1 flex min-h-[max(2rem,var(--tap))] items-center gap-2 px-1 text-sm font-medium')}
        >
          <ArrowLeftRight className="h-4 w-4 shrink-0" />
          {t('Trocar de evento')}
        </Link>
      </div>

      <nav aria-label={t('Menu principal')} className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain', isNarrow ? 'p-1.5' : 'px-3 py-2')}>
        {menu.isLoading ? (
          <div aria-hidden className="space-y-3 p-2">
            {Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-7 bg-olimpics-green-deep/10" />)}
          </div>
        ) : isNarrow ? <NarrowGroups menu={menu} /> : <OpenGroups menu={menu} />}
        {!isNarrow && <LanguagePicker className="pl-3 text-sm" />}
      </nav>

      <div className={cn('flex items-center gap-1 border-t border-olimpics-green-deep/15 py-2', isNarrow ? 'flex-col px-1.5' : 'px-2')}>
        <NavLink
          to="/athlete-profile"
          title={name}
          className={cn(ON_CREAM, 'aria-[current=page]:bg-olimpics-green-deep/10', isNarrow ? NARROW_ITEM : 'flex min-w-0 flex-1 items-center gap-2.5 p-1.5')}
        >
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olimpics-green-deep text-sm font-semibold text-white">
            {user && name && getInitials(user)}
          </span>
          <span className="min-w-0 text-xs">
            {!isNarrow && (name
              ? <span className="line-clamp-2 break-words text-sm font-semibold leading-tight">{name}</span>
              : <Skeleton className="mb-1.5 h-3.5 w-28 bg-olimpics-green-deep/10" />)}
            {t('Meu perfil')}
          </span>
        </NavLink>
        <button
          type="button"
          onClick={logout}
          className={cn(ON_CREAM, isNarrow ? NARROW_ITEM : 'flex min-h-[max(2.25rem,var(--tap))] shrink-0 items-center gap-1.5 px-2 text-sm font-medium')}
        >
          <LogOut className="h-[1.125rem] w-[1.125rem] shrink-0" />
          {t('Sair')}
        </button>
        {question}
      </div>
    </aside>
  );
}
