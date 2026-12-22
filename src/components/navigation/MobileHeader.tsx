import { ArrowLeftRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { getInitials } from '@/lib/userDisplay';

/** Topo das telas logadas no celular: em que evento a pessoa está, troca de evento e perfil */
export function MobileHeader() {
  const { user } = useAuth();
  const { activeEvent } = useActiveEvent();

  if (!user) return null;

  return (
    <header
      className="sticky top-0 z-40 flex h-14 items-center gap-2 px-4 text-white shadow-sm md:hidden"
      style={{ background: 'hsl(var(--sidebar-background))' }}
    >
      <p className="line-clamp-3 min-w-0 flex-1 text-[13px] font-semibold leading-[1.2]">
        {activeEvent?.nome ?? 'Olímpia Manager'}
      </p>
      <Link
        to={EVENT_SELECTION_ROUTE}
        aria-label="Trocar de evento"
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium hover:bg-white/10"
      >
        <ArrowLeftRight className="h-4 w-4" />
        Trocar
      </Link>
      <Link
        to="/athlete-profile"
        aria-label="Meu perfil"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold hover:bg-white/25"
      >
        {getInitials(user)}
      </Link>
    </header>
  );
}
