import { type ReactNode, useRef } from 'react';
import { type LucideIcon, Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { goBackScreens } from '@/hooks/useBackButton';
import { cn } from '@/lib/utils';
import { MenuSheet } from './MenuSheet';
import { SheetLink } from './parts';
import type { TaskMenu } from './useTaskMenu';
import { t } from '@/i18n/t';

/** Barra de baixo do celular: as telas que a pessoa mais usa e o Menu, com todo o resto */
export function BottomBar({ menu }: { menu: TaskMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  // O menu aberto é uma entrada do histórico: o voltar do celular fecha o menu, sem sair da tela
  const isOpen = !!location.state?.menu;
  const lastChange = useRef(0);

  const handleOpenChange = (open: boolean) => {
    // "Menu" e "Fechar" ficam no mesmo lugar: o toque duplo abriria e fecharia na hora
    if (Date.now() - lastChange.current < 600) return;
    lastChange.current = Date.now();
    if (open) navigate({ pathname: location.pathname, search: location.search }, { state: { ...location.state, menu: true } });
    else goBackScreens();
  };

  return (
    <Dialog open={isOpen} inHistory onOpenChange={handleOpenChange}>
      <Bar menu={menu} className="fixed inset-x-0 bottom-0 z-40 lg:hidden print:hidden">
        <DialogTrigger className={SLOT}>
          <SlotContent icon={Menu} label={t('Menu')} isActive={!menu.isLoading && !menu.bar.includes(menu.current)} />
        </DialogTrigger>
      </Bar>
      <MenuSheet menu={menu}>
        <Bar menu={menu} isInSheet>
          <DialogClose className={SLOT}><SlotContent icon={X} label={t('Fechar')} isActive /></DialogClose>
        </Bar>
      </MenuSheet>
    </Dialog>
  );
}

const SLOT = 'last:col-start-4 flex min-h-16 min-w-0 flex-col items-center gap-0.5 rounded-lg pb-1.5 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

const SlotContent = ({ icon: Icon, label, isActive }: { icon: LucideIcon; label: string; isActive: boolean }) => (
  <>
    <span className={cn('flex h-7 w-14 items-center justify-center rounded-full', isActive ? 'bg-olimpics-green-deep text-white' : 'text-gray-700')}>
      <Icon className="h-[1.375rem] w-[1.375rem]" />
    </span>
    {/* O limite é para o nome continuar no lugar dele com a letra do aparelho aumentada */}
    <span className={cn('max-w-full hyphens-auto break-words text-center text-[clamp(12px,0.8125rem,3.75vw)] leading-tight', isActive ? 'font-bold text-olimpics-green-deep' : 'font-medium text-gray-700')}>{label}</span>
  </>
);

interface BarProps {
  menu: TaskMenu;
  className?: string;
  isInSheet?: boolean;
  children: ReactNode;
}

function Bar({ menu: { bar, current, isLoading }, className, isInSheet, children }: BarProps) {
  const BarLink = isInSheet ? SheetLink : Link;

  return (
    <nav aria-label={t('Telas mais usadas')} className={cn('safe-area-inset-bottom border-t bg-white shadow-[0_-2px_12px_rgba(18,64,42,0.08)]', className)}>
      <div className="mx-auto grid max-w-xl grid-cols-4">
        {isLoading && [0, 1, 2].map(index => (
          <div key={index} aria-hidden className={SLOT}><Skeleton className="h-7 w-14 rounded-full" /><Skeleton className="mt-1 h-3 w-14" /></div>
        ))}
        {bar.map(({ id, to, icon, label, shortLabel = label }) => (
          <BarLink key={id} to={to} aria-current={id === current?.id ? 'page' : undefined} className={SLOT}>
            <SlotContent icon={icon} label={shortLabel} isActive={id === current?.id && !isInSheet} />
          </BarLink>
        ))}
        {children}
      </div>
    </nav>
  );
}
