import { SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { t } from '@/i18n/t';

export default function NotFound() {
  const { user } = useAuth();
  // Com o menu em volta, o título da página já é o da moldura
  const Title = user ? 'h2' : 'h1';

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      {/* Quem já entrou vê o logo no menu em volta */}
      {!user && (
        <Link to="/" className="mb-2">
          <img src={eeccLogo} alt={t('Olímpia Manager, ir para o início')} className="h-14 w-14 object-contain" />
        </Link>
      )}
      <SearchX className="h-12 w-12 text-muted-foreground" />
      <Title className="font-display text-[1.75rem] font-semibold leading-tight">{t('Página não encontrada')}</Title>
      <p className="max-w-md">{t('O endereço pode estar errado ou a página não existe mais.')}</p>
      <Button asChild size="lg" className="min-h-12 text-base"><Link to="/" replace>{t('Ir para o início')}</Link></Button>
    </div>
  );
}
