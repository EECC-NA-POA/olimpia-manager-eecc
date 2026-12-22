
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { EventRegulation } from '@/lib/types/database';
import { useEventData } from '@/hooks/useEventData';
import '../styles/regulation-display.css';

const EventRegulations = () => {
  const { currentEventId } = useAuth();
  const { data: event } = useEventData(currentEventId);

  const { data: regulation, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['active-regulation', currentEventId],
    queryFn: async () => {
      if (!currentEventId) return null;
      
      const { data, error } = await supabase
        .from('eventos_regulamentos')
        .select('*')
        .eq('evento_id', currentEventId)
        .eq('is_ativo', true)
        .order('criado_em', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      return data as EventRegulation | null;
    },
    enabled: !!currentEventId,
  });

  // Check if the link is a PDF or Google Drive document
  const isPDFOrDriveDoc = (url: string | null) => {
    if (!url) return false;
    const lowerUrl = url.toLowerCase();
    return lowerUrl.includes('.pdf') || lowerUrl.includes('pdf') || lowerUrl.includes('drive.google.com');
  };

  // Convert Google Drive view link to embed link
  const getEmbedUrl = (url: string | null) => {
    if (!url) return null;
    
    // If it's a Google Drive link, convert to embed format
    if (url.includes('drive.google.com')) {
      // Extract file ID from various Google Drive URL formats
      let fileId = null;
      
      // Format: https://drive.google.com/file/d/FILE_ID/view
      const viewMatch = url.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
      if (viewMatch) {
        fileId = viewMatch[1];
      }
      
      // Format: https://drive.google.com/open?id=FILE_ID
      const openMatch = url.match(/[?&]id=([a-zA-Z0-9-_]+)/);
      if (openMatch) {
        fileId = openMatch[1];
      }
      
      if (fileId) {
        return `https://drive.google.com/file/d/${fileId}/preview`;
      }
    }
    
    // Return original URL for regular PDFs
    return url;
  };

  if (isLoading) {
    return <LoadingState />;
  }

  if (isLoadingError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar o regulamento" />;
  }

  return (
    <div className="md:px-6 md:py-6">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">Regulamento</h1>
          <p className="text-muted-foreground">
            Regulamento oficial do evento {event?.nome || 'atual'}
          </p>
        </div>

        {regulation ? (
          <Card className="overflow-hidden">
            <CardContent className="p-4 md:p-6">
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-semibold md:text-2xl">{regulation.titulo}</h2>
                  <div className="text-sm text-muted-foreground">Versão: {regulation.versao}</div>
                </div>

                {regulation.regulamento_link && (
                  <Button asChild size="lg" className="w-full text-base md:w-auto md:self-start">
                    <a href={regulation.regulamento_link} target="_blank" rel="noopener noreferrer">
                      <ExternalLink />
                      Abrir o regulamento
                    </a>
                  </Button>
                )}

                {/* No celular o quadro prende a rolagem e muitos navegadores nem mostram o PDF: lá fica só o botão */}
                {regulation.regulamento_link && isPDFOrDriveDoc(regulation.regulamento_link) && (
                  <iframe
                    src={getEmbedUrl(regulation.regulamento_link)}
                    className="hidden h-[75vh] w-full rounded-lg border md:block"
                    title="Regulamento do evento"
                    loading="lazy"
                  />
                )}

                {regulation.is_regulamento_texto !== false && regulation.regulamento_texto ? (
                  <div 
                    className="regulation-content mt-4 text-left"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(regulation.regulamento_texto) }}
                  />
                ) : !regulation.regulamento_link ? (
                  <p className="py-4 text-center text-muted-foreground">
                    O texto do regulamento ainda não está disponível. Fale com a organização.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            title="Ainda não há regulamento"
            description="Quando a organização publicar, ele aparece aqui."
          />
        )}
      </div>
    </div>
  );
};

export default EventRegulations;
