
import React from 'react';
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/ui/responsive-table";
import { ErrorState } from "@/components/dashboard/components/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, AlertCircle } from "lucide-react";
import { LoadingImage } from "@/components/ui/loading-image";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AthleteScore {
  atleta_id: string;
  modalidade_nome: string;
  pontuacao_total: number;
  media_pontuacao: number;
}

const COLUMNS: ResponsiveColumn<AthleteScore>[] = [
  { header: 'Modalidade', isTitle: true, className: 'font-medium', cell: score => score.modalidade_nome },
  { header: 'Pontuação Total', className: 'text-right', cell: score => score.pontuacao_total },
  {
    header: 'Média',
    className: 'text-right',
    cell: score => typeof score.media_pontuacao === 'number' ? score.media_pontuacao.toFixed(2) : '-',
  },
];

interface AthleteScoresSectionProps {
  athleteId: string;
  eventId: string | null;
}

export default function AthleteScoresSection({ athleteId, eventId }: AthleteScoresSectionProps) {
  const { data: scores, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['athlete-scores', athleteId, eventId],
    queryFn: async () => {
      if (!eventId) {
        console.warn('No event ID provided, cannot fetch scores');
        return [];
      }
      
      console.log('Fetching athlete scores for:', athleteId, 'in event:', eventId);
      
      // Set the current event ID in the session context
      const { error: configError } = await supabase.rpc('set_config', {
        parameter: 'app.current_event_id',
        value: eventId
      });

      if (configError) {
        console.error('Error setting event ID in session:', configError);
        // Continue anyway
      }
      
      const { data, error } = await supabase
        .from('vw_pontuacoes_gerais_atletas')
        .select('*')
        .eq('atleta_id', athleteId)
        .eq('evento_id', eventId);

      if (error) {
        console.error('Error fetching athlete scores:', error);
        throw error;
      }

      console.log(`Found ${data?.length || 0} scores for athlete ${athleteId} in event ${eventId}`);
      return data as AthleteScore[];
    },
    enabled: !!athleteId && !!eventId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <LoadingImage size="sm" />
      </div>
    );
  }

  if (isLoadingError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar as suas pontuações" />;
  }

  if (!scores?.length) {
    return (
      <Alert variant="default" className="bg-yellow-50 border-yellow-200">
        <AlertCircle className="h-4 w-4 text-amber-700" />
        <AlertDescription>
          Ainda não há registros de pontuação disponíveis.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-olimpics-green-primary">
          <Trophy className="h-5 w-5" />
          Desempenho nas Modalidades
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveTable
          columns={COLUMNS}
          rows={scores}
          rowKey={(score, index) => `${score.modalidade_nome}-${index}`}
        />
      </CardContent>
    </Card>
  );
}
