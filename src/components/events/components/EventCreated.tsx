import { Link } from 'react-router-dom';
import { ShareEvent } from '@/components/public-events/ShareEvent';
import { Button } from '@/components/ui/button';
import { getEventPath } from '@/lib/publicEvents';
import type { CreatedEvent } from '../services/eventCreationService';

export function EventCreated({ created: { event, missing }, onClose }: { created: CreatedEvent; onClose: () => void }) {
  return (
    <div className="space-y-5">
      <p className="break-words text-xl font-semibold">{event.nome}</p>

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

      <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:justify-end">
        {event.visibilidade_publica && (
          <Button asChild variant="outline" size="lg" className="text-base"><Link to={getEventPath(event)}>Ver a página</Link></Button>
        )}
        <Button size="lg" className="text-base" onClick={onClose}>Concluir</Button>
      </div>
    </div>
  );
}
