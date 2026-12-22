import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { ShareEvent } from '@/components/public-events/ShareEvent';
import { Button } from '@/components/ui/button';
import { parseEventDescription } from '@/lib/eventInfo';
import { getEventPath } from '@/lib/publicEvents';
import { supabase } from '@/lib/supabase';
import type { Event } from '@/lib/types/database';

const fetchHasBranches = async (eventId: string) => {
  const { data, error } = await supabase.from('eventos_filiais').select('filial_id').eq('evento_id', eventId).limit(1);
  if (error) throw error;
  return data.length > 0;
};

/** Link da página de divulgação, com o que ainda falta nela */
export function EventPublicPage({ event }: { event: Event }) {
  const { data: hasBranches } = useQuery({
    queryKey: ['event-has-branches', event.id],
    queryFn: () => fetchHasBranches(event.id),
    refetchOnMount: 'always',
  });

  if (!event.visibilidade_publica || event.status_evento === 'encerrado_oculto') {
    return (
      <section className="space-y-2 rounded-md bg-amber-100 p-4 text-base text-amber-950">
        <h3 className="text-lg font-semibold">A página do evento está desligada</h3>
        <p>{event.visibilidade_publica ? 'A situação “Encerrado e escondido” tira o evento do ar.' : 'Ligue “Página pública” no fim desta tela e salve, para poder compartilhar.'}</p>
      </section>
    );
  }

  const { info } = parseEventDescription(event.descricao);
  const missing = [
    hasBranches === false && 'Nenhuma sede marcada em Sedes que participam: ninguém consegue se inscrever.',
    !event.data_inicio_evento && 'O dia do evento.',
    !(info.place || info.address) && 'O local e o endereço, para o mapa abrir no lugar certo.',
    !event.foto_evento && 'Uma foto. Sem ela aparece a ilustração da escola.',
  ].filter(Boolean);

  return (
    <section className="space-y-4 rounded-md border border-primary/30 bg-primary/5 p-4">
      <div>
        <h3 className="text-lg font-semibold">Página do evento</h3>
        <p className="text-base">Mande este link para os atletas se inscreverem.</p>
      </div>
      <div className="flex flex-col gap-3 lg:flex-row">
        <ShareEvent event={event} />
        <Button asChild variant="outline" size="lg" className="text-base">
          <a href={getEventPath(event)} target="_blank" rel="noopener noreferrer"><ExternalLink />Ver a página</a>
        </Button>
      </div>
      {missing.length > 0 && (
        <div className="text-base">
          <p className="font-semibold">Falta na página:</p>
          <ul className="list-disc pl-5">{missing.map(item => <li key={item as string}>{item}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
