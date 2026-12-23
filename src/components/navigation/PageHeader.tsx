import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { switchItemClass, switchListClass } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { RefreshButton } from './parts';
import { getPlaceUrl } from './tasks';
import type { TaskMenu } from './useTaskMenu';

const ActionsSlot = createContext<HTMLElement | null>(null);
export const PageActionsProvider = ActionsSlot.Provider;

/** Botões da seção no alto da página, ao lado do título */
export function PageActions({ children }: { children: ReactNode }) {
  const slot = useContext(ActionsSlot);
  return slot && createPortal(children, slot);
}

interface PageHeaderProps {
  menu: TaskMenu;
  actionsRef: (slot: HTMLElement | null) => void;
}

/** Cabeçalho único das telas com menu. No celular o título já está na barra do alto. */
export const PageHeader = ({ menu: { title, hint, current, place, canRefresh }, actionsRef }: PageHeaderProps) => (
  <header className={cn('mb-5 grid gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto] lg:mb-7', !hint && 'max-lg:hidden')}>
    <div className="max-w-2xl">
      <h1 className="hidden font-display text-[2.5rem] font-semibold leading-none text-olimpics-green-deep lg:block">{title}</h1>
      {hint && <p className="text-base leading-snug text-gray-700 lg:mt-2">{hint}</p>}
    </div>

    {current && current.views.length > 1 && (
      <nav aria-label={`Partes de ${title}`} className={cn(switchListClass, 'mt-4 sm:col-span-2 sm:justify-self-start')}>
        {current.views.map(view => (
          <Link key={view.label} to={getPlaceUrl(view)} aria-current={view === place ? 'page' : undefined} className={switchItemClass}>
            {view.label}
          </Link>
        ))}
      </nav>
    )}

    {/* No celular vem depois da troca: ela não pode sair do lugar quando o botão aparece */}
    <div className="flex items-start gap-2 sm:col-start-2 sm:row-start-1">
      {canRefresh && <RefreshButton className="hidden text-gray-700 lg:inline-flex" />}
      <div ref={actionsRef} className="mt-4 flex w-full flex-wrap gap-2 empty:hidden max-sm:[&>*]:w-full sm:mt-0" />
    </div>
  </header>
);
