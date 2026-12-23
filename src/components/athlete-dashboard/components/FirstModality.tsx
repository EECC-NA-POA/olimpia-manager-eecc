import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { hasVacancy } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';
import type { AvailableModality, useAvailableModalities } from '../hooks/useAvailableModalities';
import { CARD, PENDING_CARD } from './Section';

interface FirstModalityProps {
  query: ReturnType<typeof useAvailableModalities>;
  /** Todas as abertas do evento e, delas, as que servem para a pessoa */
  notTaken: AvailableModality[];
  forAthlete: AvailableModality[];
  onChoose: () => void;
}

/** Para quem ainda não tem nenhuma modalidade: o convite ou por que não dá para escolher */
export function FirstModality({ query, notTaken, forAthlete, onChoose }: FirstModalityProps) {
  if (!query.data) {
    return <ErrorState compact message="Não foi possível carregar as modalidades" onRetry={() => query.refetch()} />;
  }
  if (forAthlete.some(hasVacancy)) {
    return (
      <section className={cn(PENDING_CARD, 'self-start')}>
        <h2 className="text-lg font-semibold leading-snug">Escolha as suas modalidades</h2>
        <p className="mt-1 text-base">Para competir, você precisa de pelo menos uma.</p>
        <Button className="mt-4 h-12 w-full text-base" onClick={onChoose}>Escolher modalidade</Button>
      </section>
    );
  }
  return (
    <p className={cn(CARD, 'self-start p-4 text-base')}>
      {notTaken.length === 0 ? 'Nenhuma modalidade está aberta agora. Fale com a organização.'
        : forAthlete.length > 0 ? 'As modalidades para você estão sem vagas agora. Fale com a organização.'
        : (
          <>
            Nenhuma modalidade aberta é para o seu gênero e a sua idade. Está errado?{' '}
            <Link to="/athlete-profile" className="tap-area font-medium text-primary underline">Corrija no seu perfil</Link>.
          </>
        )}
    </p>
  );
}
