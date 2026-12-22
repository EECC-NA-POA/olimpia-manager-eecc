import { useNavigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

export default function NotFound() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4 px-4 text-center">
      <SearchX className="h-12 w-12 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <p className="text-base text-muted-foreground max-w-md">
        O endereço pode estar errado ou a página não existe mais.
      </p>
      <Button size="lg" onClick={() => navigate('/', { replace: true })}>
        {user ? 'Ir para o meu painel' : 'Ir para o início'}
      </Button>
    </div>
  );
}
