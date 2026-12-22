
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

  // Open external link in a new tab
  const openExternalLink = (url: string | null) => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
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
                  <div className="flex justify-center mb-4">
                    <Button 
                      onClick={() => openExternalLink(regulation.regulamento_link)}
                      className="flex items-center gap-2"
                      variant="outline"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Abrir em Nova Aba
                    </Button>
                  </div>
                )}

                {/* PDF/Drive Document Embed Section */}
                {regulation.regulamento_link && isPDFOrDriveDoc(regulation.regulamento_link) && (
                  <div className="w-full mb-6">
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                      <h3 className="text-lg font-medium mb-2">Visualização do Documento</h3>
                      <p className="text-sm text-muted-foreground">
                        O documento está sendo exibido abaixo. Caso não consiga visualizar, use o botão acima para abrir em nova aba.
                      </p>
                    </div>
                    <div className="border rounded-lg overflow-hidden">
                      <iframe
                        src={getEmbedUrl(regulation.regulamento_link)}
                        className="w-full h-[842px] border-0"
                        title="Regulamento do Evento"
                        loading="lazy"
                      />
                    </div>
                  </div>
                )}

                {regulation.is_regulamento_texto !== false && regulation.regulamento_texto ? (
                  <div 
                    className="regulation-content mt-4 text-left"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(regulation.regulamento_texto) }}
                  />
                ) : regulation.is_regulamento_texto === false && !regulation.regulamento_link ? (
                  <p className="text-center text-muted-foreground py-4">
                    O regulamento não está disponível para visualização no momento.
                  </p>
                ) : regulation.is_regulamento_texto === false && regulation.regulamento_link ? (
                  <p className="text-center text-muted-foreground py-4">
                    Utilize o botão acima para acessar o regulamento completo.
                  </p>
                ) : !regulation.regulamento_link ? (
                  <p className="text-center text-muted-foreground py-4">
                    Este regulamento não possui conteúdo disponível.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            title="Nenhum regulamento ativo"
            description="Não há regulamentos ativos para este evento."
          />
        )}
      </div>
    </div>
  );
};

export default EventRegulations;
