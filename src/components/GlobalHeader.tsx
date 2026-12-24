import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { PAGE_WIDTH } from '@/components/public-events/pageWidth';
import { Button } from '@/components/ui/button';
import { EVENT_SELECTION_ROUTE, isEventsPath, isPublicPath } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { isEventPagePath } from '@/lib/access/returnTo';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

/** Perto do topo da página o cabeçalho nunca some */
const HIDE_AFTER = 100;

export function GlobalHeader() {
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  const [isVisible, setIsVisible] = useState(true);

  // Some ao descer e volta ao subir
  useEffect(() => {
    let lastY = window.scrollY;
    const handleScroll = () => {
      setIsVisible(window.scrollY <= lastY || window.scrollY <= HIDE_AFTER);
      lastY = window.scrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // As telas logadas têm cabeçalho próprio
  if (!isPublicPath(pathname) && !isEventsPath(pathname)) return null;
  const isEventPage = isEventPagePath(pathname);

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 h-14 border-b bg-white transition-transform duration-300 focus-within:translate-y-0', !isVisible && '-translate-y-full')}>
      <div className={cn(PAGE_WIDTH, 'flex h-full items-center justify-between gap-3')}>
        {/* A página inicial manda quem já entrou para os eventos da pessoa */}
        <Link to={user ? '/events' : '/'} className="flex h-full min-w-0 max-w-[17rem] grow flex-wrap items-center gap-x-2.5 overflow-hidden rounded-md outline-offset-[-2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          <img src={eeccLogo} alt="" width={314} height={400} className="h-full w-auto py-1.5" />
          {/* As duas caixas quebram para fora da área visível: com letra grande, o nome que não cabe sai inteiro, em vez de aparecer cortado */}
          <span className="flex h-full w-min grow flex-col flex-wrap justify-center overflow-hidden text-olimpics-green-deep">
            <span className="w-full font-semibold leading-[1.15]">{t('Olímpia Manager')}</span>
            <span className={cn('w-full text-xs/tight font-medium', user && 'hidden sm:block')}>{t('Escola do Esporte com Coração')}</span>
          </span>
        </Link>
        {isEventsPath(pathname) && (
          user ? (
            <Button asChild className="h-11 shrink-0 px-4 text-base"><Link to={EVENT_SELECTION_ROUTE}>{t('Meus eventos')}</Link></Button>
          ) : (
            // Na página do evento, quem entra por aqui volta para o mesmo evento
            <Button asChild variant={isEventPage ? 'outline' : 'default'} className={cn('h-11 shrink-0 px-4 text-base', isEventPage && 'border-primary text-primary')}>
              <Link to="/login" state={isEventPage ? { from: pathname + search } : undefined}>{t('Entrar')}</Link>
            </Button>
          )
        )}
      </div>
    </header>
  );
}
