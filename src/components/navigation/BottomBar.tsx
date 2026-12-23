import type { ReactNode } from 'react';
import { type LucideIcon, Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { MenuSheet } from './MenuSheet';
import type { TaskMenu } from './useTaskMenu';

/** Barra de baixo do celular: as telas que a pessoa mais usa e o Menu, com todo o resto */
export function BottomBar({ menu }: { menu: TaskMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  // O menu aberto é uma entrada do histórico: o voltar do celular fecha o menu, sem sair da tela
  const isOpen = !!location.state?.menu;

  const handleOpenChange = (open: boolean) => {
    if (open) navigate({ pathname: location.pathname, search: location.search }, { state: { ...location.state, menu: true } });
    else navigate(-1);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <Bar menu={menu} className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <DialogTrigger className={SLOT}>
          <SlotContent icon={Menu} label="Menu" isActive={menu.groups.length > 0 && !menu.bar.includes(menu.current)} />
        </DialogTrigger>
      </Bar>
      <MenuSheet menu={menu}>
        <Bar menu={menu} isInSheet>
          <DialogClose className={SLOT}><SlotContent icon={X} label="Fechar" isActive /></DialogClose>
        </Bar>
      </MenuSheet>
    </Dialog>
  );
}

const SLOT = 'last:col-start-4 flex min-h-16 min-w-0 flex-col items-center gap-0.5 rounded-lg px-0.5 pb-1.5 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

const SlotContent = ({ icon: Icon, label, isActive }: { icon: LucideIcon; label: string; isActive: boolean }) => (
  <>
    <span className={cn('flex h-7 w-14 items-center justify-center rounded-full', isActive ? 'bg-olimpics-green-deep text-white' : 'text-gray-700')}>
      <Icon className="h-[1.375rem] w-[1.375rem]" />
    </span>
    <span className={cn('text-center text-xs leading-tight min-[360px]:text-[0.8125rem]', isActive ? 'font-bold text-olimpics-green-deep' : 'font-medium text-gray-700')}>{label}</span>
  </>
);

interface BarProps {
  menu: TaskMenu;
  className?: string;
  isInSheet?: boolean;
  children: ReactNode;
}

const Bar = ({ menu: { bar, current }, className, isInSheet, children }: BarProps) => (
  <nav aria-label="Telas mais usadas" className={cn('safe-area-inset-bottom border-t bg-white shadow-[0_-2px_12px_rgba(18,64,42,0.08)]', className)}>
    <div className="mx-auto grid max-w-xl grid-cols-4 px-1">
      {bar.map(({ id, to, icon, label }) => (
        <Link key={id} to={to} replace={isInSheet} aria-current={id === current?.id ? 'page' : undefined} className={SLOT}>
          <SlotContent icon={icon} label={label} isActive={id === current?.id && !isInSheet} />
        </Link>
      ))}
      {children}
    </div>
  </nav>
);
