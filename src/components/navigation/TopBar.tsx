import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RefreshButton, UnreadBadge } from './parts';
import type { TaskMenu } from './useTaskMenu';

/** Alto do celular: o nome do evento rola junto com a página, o nome da tela fica sempre à vista */
export function TopBar({ menu: { eventName, title, isDetail, canRefresh, unreadCount } }: { menu: TaskMenu }) {
  const Title = isDetail ? 'p' : 'h1';

  return (
    <>
      <p className="min-h-[1.625rem] text-balance bg-olimpics-green-deep px-4 pt-2 text-[0.8125rem] font-medium leading-snug text-white/85 sm:px-6 lg:hidden">{eventName}</p>
      <header className="sticky top-0 z-40 flex min-h-14 items-center bg-olimpics-green-deep py-1 pl-4 pr-1.5 text-white sm:pl-6 sm:pr-3.5 lg:hidden">
        <Title className="min-w-0 flex-1 font-display text-[1.75rem] font-semibold leading-none">{title}</Title>
        {canRefresh && <RefreshButton iconOnly className="h-12 w-12 hover:bg-white/10 hover:text-white [&_svg]:size-5" />}
        <Link
          to="/notifications"
          aria-label={unreadCount > 0 ? `Notificações: ${unreadCount} não lidas` : 'Notificações'}
          className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Bell className="h-6 w-6" />
          <UnreadBadge count={unreadCount} className="absolute right-0.5 top-0.5" />
        </Link>
      </header>
    </>
  );
}
