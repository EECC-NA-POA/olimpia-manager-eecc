import { useEffect, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ShareEvent } from '@/components/public-events/ShareEvent';
import { Button } from '@/components/ui/button';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { getEventPath } from '@/lib/publicEvents';
import type { CreatedEvent } from './services/eventCreationService';

export function EventCreated({ created: { event, missing } }: { created: CreatedEvent }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  return (
    <div className="space-y-5 pt-6">
      <div className="space-y-2 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
        <h2 ref={titleRef} tabIndex={-1} className="text-xl font-bold outline-none">Evento criado</h2>
        <p className="break-words text-lg font-semibold">{event.nome}</p>
        {event.visibilidade_publica && <p className="text-base">A página dele já existe. Mande para os atletas.</p>}
      </div>

      {missing.length > 0 && (
        <div role="alert" className="space-y-2 rounded-md bg-amber-100 p-4 text-base text-amber-950">
          <p className="font-semibold">O evento existe, mas isto não foi gravado:</p>
          <ul className="list-disc pl-5">{missing.map(item => <li key={item}>{item}</li>)}</ul>
          <p>Não crie outro. Complete em Administração, dentro do evento.</p>
        </div>
      )}

      {event.visibilidade_publica ? (
        <ShareEvent event={event} />
      ) : (
        <p className="text-base">A página está desligada. Ligue em Administração, Informações Básicas, quando quiser divulgar.</p>
      )}

      <div className="grid gap-3 border-t pt-5">
        {event.visibilidade_publica && (
          <Button asChild variant="outline" size="lg" className="text-base"><Link to={getEventPath(event)}>Ver a página</Link></Button>
        )}
        <Button asChild size="lg" className="text-base"><Link to={EVENT_SELECTION_ROUTE} replace>Concluir</Link></Button>
      </div>
    </div>
  );
}
