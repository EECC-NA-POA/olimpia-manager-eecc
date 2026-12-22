import { Home, MoreHorizontal } from 'lucide-react';
import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useMenuItems } from '@/components/navigation/hooks/useMenuItems';
import { EVENT_SELECTION_ROUTE, isPublicPath } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { getHomePath } from '@/lib/access/roles';
import { cn } from '@/lib/utils';

const BAR_PATHS = ['/cronograma', '/notifications'];

const slotClass = (active: boolean) =>
  cn(
    'flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-xs transition-colors',
    active ? 'bg-accent font-semibold text-primary' : 'text-muted-foreground'
  );

/** Barra de baixo do celular. Não aparece nas páginas públicas nem na escolha de evento. */
export const MobileNavigationLink = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (!user || isPublicPath(pathname) || pathname === EVENT_SELECTION_ROUTE) return null;
  return <MobileNavigation currentPath={pathname} />;
};

function MobileNavigation({ currentPath }: { currentPath: string }) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const menuItems = useMenuItems(async () => {
    await signOut();
    toast.success('Você saiu da sua conta.');
  });

  // "Início" é a tela principal de cada papel: painel do organizador, do juiz, do atleta...
  const homePath = getHomePath(user);
  const links = menuItems.filter(item => !item.isAction);
  const barItems = BAR_PATHS.flatMap(path => links.filter(item => item.path === path));
  const moreItems = links.filter(item => item.path !== homePath && !BAR_PATHS.includes(item.path));
  const actionItems = menuItems.filter(item => item.isAction);

  return (
    <nav
      aria-label="Menu principal"
      className="safe-area-inset-bottom fixed inset-x-0 bottom-0 z-50 border-t bg-white shadow-[0_-2px_16px_rgba(0,0,0,0.06)] md:hidden"
    >
      <div className="grid grid-cols-4 gap-1 px-1 py-1">
        <BarLink to={homePath} active={currentPath === homePath} icon={<Home className="h-5 w-5" />} label="Início" />
        {barItems.map(item => (
          <BarLink
            key={item.path}
            to={item.path}
            active={currentPath === item.path}
            icon={item.icon}
            label={item.label}
            badge={item.badge}
          />
        ))}

        <DropdownMenu>
          <DropdownMenuTrigger className={slotClass(moreItems.some(item => item.path === currentPath))}>
            <MoreHorizontal className="h-5 w-5" />
            Mais
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 overflow-y-auto rounded-xl"
          >
            {moreItems.map(item => (
              <DropdownMenuItem
                key={item.path}
                onSelect={() => navigate(item.path)}
                className={cn('gap-3 text-base', item.path === currentPath && 'font-semibold text-primary')}
              >
                {item.icon}
                {item.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {actionItems.map(item => (
              <DropdownMenuItem
                key={item.label}
                onSelect={item.action}
                className={cn('gap-3 text-base', item.danger && 'text-destructive focus:text-destructive')}
              >
                {item.icon}
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}

interface BarLinkProps {
  to: string;
  active: boolean;
  icon: ReactNode;
  label: string;
  badge?: number;
}

const BarLink = ({ to, active, icon, label, badge = 0 }: BarLinkProps) => (
  <Link to={to} aria-current={active ? 'page' : undefined} className={slotClass(active)}>
    <span className="relative">
      {icon}
      {badge > 0 && (
        <span className="absolute -right-3 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-semibold text-white">
          {badge > 99 ? '99+' : badge}
          <span className="sr-only"> não lidas</span>
        </span>
      )}
    </span>
    {label}
  </Link>
);
