import { Link, useNavigate, useLocation } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { Button } from '@/components/ui/button';
import { EVENT_SELECTION_ROUTE, isEventsPath, isPublicPath } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';

export function GlobalHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  // As telas logadas têm cabeçalho próprio
  const isPublicRoute = isPublicPath(location.pathname);

  const { user } = useAuth();
  const showsAccess = isEventsPath(location.pathname);

  const handleClick = () => {
    // A página inicial manda quem já entrou para os eventos da pessoa
    navigate(user ? '/events' : '/');
  };

  useEffect(() => {
    const controlHeader = () => {
      if (typeof window !== 'undefined') {
        if (window.scrollY > lastScrollY && window.scrollY > 100) {
          // Scrolling down & past threshold
          setIsVisible(false);
        } else {
          // Scrolling up
          setIsVisible(true);
        }
        setLastScrollY(window.scrollY);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', controlHeader);
      return () => {
        window.removeEventListener('scroll', controlHeader);
      };
    }
  }, [lastScrollY]);

  if (!isPublicRoute && !showsAccess) return null;

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 w-full h-14 border-b bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/80 shadow-sm transition-transform duration-300 ${
      isVisible ? 'translate-y-0' : '-translate-y-full'
    }`}>
      <div className="container flex h-full items-center justify-between">
        <Button
          variant="ghost"
          onClick={handleClick}
          className="text-sm font-semibold text-[hsl(142,72%,22%)] hover:text-primary hover:bg-accent gap-2 px-3"
        >
          <img src={eeccLogo} alt="" className="h-9 w-9 object-contain" />
          Olímpia Manager
        </Button>
        {showsAccess && (
          <Button asChild className="px-5 text-base">
            {user ? <Link to={EVENT_SELECTION_ROUTE}>Meus eventos</Link> : <Link to="/login">Entrar</Link>}
          </Button>
        )}
      </div>
    </header>
  );
}
