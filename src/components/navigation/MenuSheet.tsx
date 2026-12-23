import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowLeftRight, CircleUserRound, LogOut, type LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { FOCUS_RING, UnreadBadge, useLogout } from './parts';
import type { TaskMenu } from './useTaskMenu';

/** Folha cheia do celular com tudo o que a pessoa pode fazer. `children`: a barra de baixo, no mesmo lugar de sempre. */
export function MenuSheet({ menu: { eventName, groups, current }, children }: { menu: TaskMenu; children: ReactNode }) {
  const { pathname } = useLocation();
  const logout = useLogout();

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        onOpenAutoFocus={event => {
          // Abre onde a pessoa está: as telas do mesmo grupo ficam à vista, sem rolar desde o alto
          const here = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-current="page"]');
          if (!here) return;
          event.preventDefault();
          here.focus();
        }}
        className="fixed inset-0 z-50 flex flex-col bg-olimpics-cream duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-bottom-10 data-[state=open]:fade-in-0 motion-reduce:!animate-none focus:outline-none"
      >
        <div className="bg-olimpics-green-deep px-4 pb-3 pt-2 text-white sm:px-6">
          <p className="text-balance text-[0.8125rem] font-medium leading-snug text-white/85">{eventName}</p>
          <DialogTitle className="mt-2.5 font-display text-[1.75rem] font-semibold leading-none tracking-normal">Menu</DialogTitle>
        </div>

        <nav aria-label="Menu" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 sm:px-6">
          <div className="mx-auto max-w-4xl">
            {groups.map(({ title, tasks }) => (
              <Group key={title} title={title}>
                {tasks.map(({ id, label, icon, to, badge }) => (
                  <Tile key={id} icon={icon} label={label} badge={badge} to={to} isCurrent={id === current?.id} />
                ))}
              </Group>
            ))}
            <Group title="Sua conta">
              <Tile icon={CircleUserRound} label="Meu perfil" to="/athlete-profile" isCurrent={pathname === '/athlete-profile'} />
              <Tile icon={ArrowLeftRight} label="Trocar de evento" to={EVENT_SELECTION_ROUTE} />
              <Tile icon={LogOut} label="Sair" onClick={logout} />
            </Group>
          </div>
        </nav>

        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="pt-5">
    <h2 className="mb-2 font-display text-[1.375rem] font-semibold leading-tight text-olimpics-green-deep">{title}</h2>
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">{children}</ul>
  </section>
);

interface TileProps {
  icon: LucideIcon;
  label: string;
  badge?: number;
  to?: string;
  isCurrent?: boolean;
  onClick?: () => void;
}

function Tile({ icon: Icon, label, badge = 0, to, isCurrent, onClick }: TileProps) {
  const className = cn(
    'flex min-h-[3.75rem] w-full items-center gap-2 rounded-xl py-2 pl-2.5 pr-1 text-left text-[0.875rem] font-semibold leading-tight transition-colors min-[360px]:text-[0.9375rem] min-[390px]:gap-2.5 min-[390px]:text-[1rem]',
    FOCUS_RING,
    isCurrent ? 'bg-olimpics-green-deep text-white' : 'bg-white text-gray-900 shadow-[0_1px_2px_rgba(18,64,42,0.12)] active:bg-accent'
  );
  const content = (
    <>
      <span className={cn('relative shrink-0', !isCurrent && 'text-primary')}>
        <Icon className="h-[1.375rem] w-[1.375rem]" />
        <UnreadBadge count={badge} className="absolute -right-2 -top-2.5" />
      </span>
      <span className="min-w-0 hyphens-auto break-words">{label}</span>
    </>
  );

  return (
    <li className="flex">
      {to ? (
        // Entra no lugar do menu no histórico: o voltar leva à tela em que a pessoa estava
        <Link to={to} replace aria-current={isCurrent ? 'page' : undefined} className={className}>{content}</Link>
      ) : (
        <button type="button" onClick={onClick} className={className}>{content}</button>
      )}
    </li>
  );
}
