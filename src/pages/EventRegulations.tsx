import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { NoEventSelected } from '@/components/dashboard/components/NoEventSelected';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { hasLoadFailed } from '@/lib/api/queryStatus';
import { parseTimestamp } from '@/lib/dates';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { supabase } from '@/lib/supabase';
import type { EventRegulation } from '@/lib/types/database';

/** Com menos do que isto, rolar a tela é mais rápido do que abrir o índice */
const MIN_CHAPTERS = 3;

const isPdfOrDriveDoc = (url: string) => /pdf|drive\.google\.com/i.test(url);

/** Link de abrir do Google Drive vira o link que aceita ser mostrado dentro da página */
const getEmbedUrl = (url: string) => {
  const fileId = url.includes('drive.google.com') && url.match(/(?:\/file\/d\/|[?&]id=)([\w-]+)/)?.[1];
  return fileId ? `https://drive.google.com/file/d/${fileId}/preview` : url;
};

/** Os capítulos são os títulos 1 e 2 que a organização marcou no editor */
const readChapters = (text: string) => {
  const { body } = new DOMParser().parseFromString(sanitizeHtml(text), 'text/html');
  const headings = [...body.querySelectorAll('h1, h2')].filter(heading => heading.textContent?.trim());
  headings.forEach((heading, index) => { heading.id = `cap-${index + 1}`; });
  return {
    html: body.innerHTML,
    chapters: headings.map(({ id, textContent }) => ({ id, title: textContent! })),
  };
};

function RegulationText({ text }: { text: string }) {
  const { html, chapters } = useMemo(() => readChapters(text), [text]);

  // O texto chega depois da página: sem isto, recarregar no capítulo 4 volta para o começo
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);

  const reading = <div className="rich-text max-w-prose" dangerouslySetInnerHTML={{ __html: html }} />;

  if (chapters.length < MIN_CHAPTERS) return reading;

  const links = (
    <ul className="pb-2">
      {chapters.map(({ id, title }) => (
        <li key={id}>
          <a href={`#${id}`} className="flex min-h-12 items-center break-words py-2 text-primary underline">{title}</a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,65ch)_16rem] xl:gap-12 xl:space-y-0">
      <details className="group max-w-prose border-y xl:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
          Capítulos
          <ChevronDown className="h-5 w-5 text-primary transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        {links}
      </details>
      {reading}
      {/* No computador o índice fica ao lado do texto e acompanha a leitura */}
      <nav aria-label="Capítulos" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] self-start overflow-y-auto border-l pl-6 xl:block">
        <p className="font-semibold">Capítulos</p>
        {links}
      </nav>
    </div>
  );
}

function Regulation({ eventId }: { eventId: string }) {
  const query = useQuery({
    queryKey: ['active-regulation', eventId],
    queryFn: async (): Promise<EventRegulation | null> => {
      const { data, error } = await supabase
        .from('eventos_regulamentos')
        .select('*')
        .eq('evento_id', eventId)
        .eq('is_ativo', true)
        .order('criado_em', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (hasLoadFailed(query)) return <ErrorState onRetry={() => query.refetch()} message="Não foi possível carregar o regulamento" />;
  if (query.isPending) return <LoadingState />;
  if (!query.data) {
    return <EmptyState title="Ainda não há regulamento" description="Quando a organização publicar, ele aparece aqui." />;
  }

  const { titulo, versao, atualizado_em, criado_em, regulamento_link: link, regulamento_texto, is_regulamento_texto } = query.data;
  const text = is_regulamento_texto !== false ? regulamento_texto : null;
  const isPdf = !!link && isPdfOrDriveDoc(link);

  return (
    <div className="space-y-5">
      <div className="max-w-prose space-y-1">
        {/* Muitos se chamam só "Regulamento", que já é o título da página */}
        {titulo && titulo.trim().toLowerCase() !== 'regulamento' && (
          <h2 className="break-words font-display text-[1.75rem] font-semibold leading-tight">{titulo}</h2>
        )}
        <p className="text-sm text-muted-foreground">
          {versao && `Versão ${versao}, de `}{format(parseTimestamp(atualizado_em ?? criado_em), 'dd/MM/yyyy')}
        </p>
      </div>

      {link && (
        <Button asChild size="lg" className="min-h-12 w-full text-base md:w-auto">
          <a href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            {isPdf ? 'Abrir o PDF' : 'Abrir o regulamento'}
          </a>
        </Button>
      )}

      {/* No celular o quadro prende a rolagem e muitos navegadores nem mostram o PDF: lá fica só o botão */}
      {isPdf && (
        <iframe src={getEmbedUrl(link)} className="hidden h-[75vh] w-full rounded-lg border md:block" title="Regulamento do evento" loading="lazy" />
      )}

      {text ? (
        <RegulationText text={text} />
      ) : !link && (
        <p>O texto do regulamento ainda não está disponível. Fale com a organização.</p>
      )}
    </div>
  );
}

/** Regulamento do evento, para ler */
export default function EventRegulations() {
  const { currentEventId } = useAuth();
  if (!currentEventId) return <NoEventSelected />;
  return <Regulation eventId={currentEventId} />;
}
