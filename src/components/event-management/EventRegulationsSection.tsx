
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { RegulationsList } from './regulation/RegulationsList';
import { RegulationForm } from './regulation/RegulationForm';
import { EventRegulation } from '@/lib/types/database';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { PageActions } from '@/components/navigation/PageHeader';
import { useAuth } from '@/contexts/AuthContext';

interface EventRegulationsSectionProps {
  eventId: string;
}

export function EventRegulationsSection({ eventId }: EventRegulationsSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [currentRegulation, setCurrentRegulation] = useState<EventRegulation | null>(null);
  const { user } = useAuth();

  const { data: regulations, isLoading } = useQuery({
    queryKey: ['regulations', eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('eventos_regulamentos')
        .select('*')
        .eq('evento_id', eventId)
        .order('criado_em', { ascending: false });
      
      if (error) throw error;
      return data as EventRegulation[];
    }
  });

  const hasRegulations = regulations && regulations.length > 0;

  const handleEdit = (regulation: EventRegulation) => {
    setCurrentRegulation(regulation);
    setIsEditing(true);
  };

  const handleAddNew = () => {
    setCurrentRegulation({
      id: '',
      evento_id: eventId,
      versao: '1.0',
      titulo: '',
      regulamento_texto: '',
      regulamento_link: null,
      is_ativo: true,
      criado_por: '',
      criado_em: '',
      atualizado_por: null,
      atualizado_em: null
    });
    setIsEditing(true);
  };

  const handleBack = () => {
    setIsEditing(false);
    setCurrentRegulation(null);
  };

  if (isLoading) {
    return <LoadingState />;
  }

  return (
    <>
      <PageActions>
        {isEditing ? (
          <Button size="lg" variant="outline" onClick={handleBack}>Voltar para a lista</Button>
        ) : (
          <Button size="lg" onClick={handleAddNew}>
            <Plus />
            Adicionar regulamento
          </Button>
        )}
      </PageActions>

      {isEditing ? (
        <RegulationForm
          eventId={eventId}
          regulation={currentRegulation}
          userId={user?.id || ''}
          onComplete={handleBack}
          onCancel={handleBack}
        />
      ) : hasRegulations ? (
        <RegulationsList eventId={eventId} onEdit={handleEdit} />
      ) : (
        <EmptyState title="Nenhum regulamento cadastrado" description="Adicione um novo regulamento para o evento." />
      )}
    </>
  );
}
