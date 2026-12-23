import { type ReactNode, useEffect, useState } from 'react';
import { ArrowLeftRight, ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { getDisplayName, getInitials } from '@/lib/userDisplay';
import { cn } from '@/lib/utils';
import { FOCUS_RING, UnreadBadge, useLogout } from './parts';
import type { MenuGroup, TaskMenu } from './useTaskMenu';

const COLLAPSED_KEY = 'olimpia_menu_recolhido';

/** O menu inteiro aberto cabe na tela? A conta usa a altura das linhas, dos títulos e do que fica em volta. */
const fitsOpen = (groups: MenuGroup[]) =>
  groups.reduce((height, { tasks }) => height + 46 + tasks.length * 42, 340) <= window.innerHeight;

const rowClass = (isCollapsed: boolean) => cn(
  'flex min-h-[max(2.5rem,var(--tap))] w-full items-center gap-3 rounded-lg text-left text-[0.9375rem] font-medium leading-tight transition-colors',
  FOCUS_RING,
  isCollapsed ? 'justify-center' : 'px-3'
);

const ON_GREEN = 'text-white hover:bg-white/15 focus-visible:ring-white focus-visible:ring-offset-0';

/** Menu recolhido: o nome aparece ao passar o mouse ou ao chegar pelo teclado */
const Named = ({ name, isCollapsed, children }: { name: string; isCollapsed: boolean; children: ReactNode }) => isCollapsed ? (
  <Tooltip delayDuration={0}>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent side="right" className="text-base font-medium">{name}</TooltipContent>
  </Tooltip>
) : children;

/** Menu do computador */
export function Sidebar({ menu }: { menu: TaskMenu }) {
  const { user } = useAuth();
  const logout = useLogout();
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');

  const toggle = () => {
    localStorage.setItem(COLLAPSED_KEY, isCollapsed ? '0' : '1');
    setIsCollapsed(!isCollapsed);
  };
  const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = isCollapsed ? 'Abrir o menu' : 'Recolher o menu';

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col bg-olimpics-cream lg:flex',
        isCollapsed ? 'w-[4.75rem]' : 'w-[17.5rem]'
      )}
    >
      <div className="bg-olimpics-green-deep px-3 pb-3 pt-3 text-white">
        <div className={cn('flex items-center gap-2.5', isCollapsed ? 'flex-col' : 'pl-1')}>
          <img src={eeccLogo} alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-1" />
          {!isCollapsed && <p className="min-w-0 flex-1 text-sm font-semibold">Olímpia Manager</p>}
          <Named name={toggleLabel} isCollapsed={isCollapsed}>
            <button type="button" aria-label={toggleLabel} onClick={toggle} className={cn(rowClass(true), ON_GREEN, 'w-11')}>
              <ToggleIcon className="h-5 w-5" />
            </button>
          </Named>
        </div>
        {!isCollapsed && <p className="text-pretty px-1 pb-2 pt-3 font-display text-2xl font-semibold leading-[1.1]">{menu.eventName}</p>}
        <Named name={`Trocar de evento (${menu.eventName ?? ''})`} isCollapsed={isCollapsed}>
          <Link to={EVENT_SELECTION_ROUTE} className={cn(rowClass(isCollapsed), ON_GREEN, !isCollapsed && 'px-1')}>
            <ArrowLeftRight className="h-5 w-5 shrink-0" />
            <span className={cn(isCollapsed && 'sr-only')}>Trocar de evento</span>
          </Link>
        </Named>
      </div>

      <nav aria-label="Menu principal" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2">
        <Groups menu={menu} isCollapsed={isCollapsed} />
      </nav>

      <div className="mx-3 border-t border-olimpics-green-deep/15 py-3">
        <Named name="Meu perfil" isCollapsed={isCollapsed}>
          <NavLink
            to="/athlete-profile"
            className={cn(rowClass(isCollapsed), 'py-1.5 text-gray-900 hover:bg-olimpics-green-deep/10 aria-[current=page]:bg-olimpics-green-deep/10', !isCollapsed && 'px-1.5')}
          >
            <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olimpics-green-deep text-sm font-semibold text-white">
              {user && getInitials(user)}
            </span>
            <span className={cn('min-w-0', isCollapsed && 'sr-only')}>
              <span className="block truncate" title={user && getDisplayName(user)}>{user && getDisplayName(user)}</span>
              <span className="mt-0.5 block text-sm font-normal text-gray-700">Meu perfil</span>
            </span>
          </NavLink>
        </Named>
        <Named name="Sair" isCollapsed={isCollapsed}>
          <button type="button" onClick={logout} className={cn(rowClass(isCollapsed), 'text-gray-800 hover:bg-olimpics-green-deep/10')}>
            <LogOut className="h-5 w-5 shrink-0" />
            <span className={cn(isCollapsed && 'sr-only')}>Sair</span>
          </button>
        </Named>
      </div>
    </aside>
  );
}

function Groups({ menu: { groups, current }, isCollapsed }: { menu: TaskMenu; isCollapsed: boolean }) {
  const currentTitle = groups.find(({ tasks }) => tasks.includes(current))?.title;
  const [opened, setOpened] = useState<Record<string, boolean>>({});

  // O grupo visitado continua aberto: se fechasse sozinho, o menu andaria debaixo do mouse
  useEffect(() => {
    if (currentTitle) setOpened(previous => ({ ...previous, [currentTitle]: true }));
  }, [currentTitle]);

  return groups.map((group, index) => (
    <Group
      key={group.title}
      group={group}
      current={current?.id}
      isFirst={index === 0}
      isCollapsed={isCollapsed}
      isOpen={opened[group.title] ?? (group.title === currentTitle || fitsOpen(groups))}
      onToggle={isOpen => setOpened(previous => ({ ...previous, [group.title]: isOpen }))}
    />
  ));
}

interface GroupProps {
  group: MenuGroup;
  current?: string;
  isFirst: boolean;
  isOpen: boolean;
  isCollapsed: boolean;
  onToggle: (isOpen: boolean) => void;
}

const Group = ({ group: { title, tasks }, current, isFirst, isOpen, isCollapsed, onToggle }: GroupProps) => (
  <div className={cn(isCollapsed && !isFirst && 'mt-2 border-t border-olimpics-green-deep/15 pt-2')}>
    {!isCollapsed && (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => onToggle(!isOpen)}
        className={cn('flex min-h-[max(2.5rem,var(--tap))] w-full items-center gap-2 rounded-lg px-3 text-left font-display text-xl font-semibold text-olimpics-green-deep hover:bg-olimpics-green-deep/5', FOCUS_RING)}
      >
        <span className="flex-1">{title}</span>
        {!isOpen && <UnreadBadge count={tasks.reduce((total, { badge }) => total + badge, 0)} className="font-sans" />}
        <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
      </button>
    )}
    {(isOpen || isCollapsed) && (
      <ul aria-label={title} className="space-y-0.5 pb-1">
        {tasks.map(({ id, label, icon: Icon, to, badge }) => (
          <li key={id}>
            <Named name={label} isCollapsed={isCollapsed}>
              <Link
                to={to}
                aria-current={id === current ? 'page' : undefined}
                className={cn(rowClass(isCollapsed), 'relative', id === current ? 'bg-olimpics-green-deep text-white' : 'text-gray-800 hover:bg-olimpics-green-deep/10')}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className={cn('min-w-0 flex-1', isCollapsed && 'sr-only')}>{label}</span>
                <UnreadBadge count={badge} className={cn(isCollapsed && 'absolute right-0.5 top-0')} />
              </Link>
            </Named>
          </li>
        ))}
      </ul>
    )}
  </div>
);
