import { SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

export default function NotFound() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      {/* Quem já entrou vê o logo no menu em volta */}
      {!user && (
        <Link to="/" className="mb-2">
          <img src={eeccLogo} alt="Olímpia Manager, ir para o início" className="h-14 w-14 object-contain" />
        </Link>
      )}
      <SearchX className="h-12 w-12 text-muted-foreground" />
      <h1 className="font-display text-[1.75rem] font-semibold leading-tight">Página não encontrada</h1>
      <p className="max-w-md">O endereço pode estar errado ou a página não existe mais.</p>
      <Button asChild size="lg" className="min-h-12 text-base"><Link to="/" replace>Ir para o início</Link></Button>
    </div>
  );
}
