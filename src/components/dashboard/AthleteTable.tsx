import { useState } from 'react';
import { ResponsiveTable, type ResponsiveColumn } from '@/components/ui/responsive-table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { AthleteManagement } from '@/lib/api';
import { AthleteRegistrationCard } from '@/components/AthleteRegistrationCard';
import { getStatusBadgeStyle } from '@/components/athlete-card/utils/statusColors';
import { EnrollmentType } from '@/hooks/useEnrollAthleteInModality';

interface AthleteTableProps {
  athletes: AthleteManagement[];
  onStatusChange: (modalityId: string, status: string, justification: string) => Promise<void>;
  onPaymentStatusChange?: (athleteId: string, status: string) => Promise<void>;
  currentUserId?: string;
  eventId?: string;
  enrollmentType?: EnrollmentType;
  readOnly?: boolean;
}

export function AthleteTable({
  athletes,
  onStatusChange,
  onPaymentStatusChange,
  currentUserId,
  eventId,
  enrollmentType,
  readOnly,
}: AthleteTableProps) {
  const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);

  if (athletes.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nenhum atleta encontrado com os filtros selecionados.
      </div>
    );
  }

  const columns: ResponsiveColumn<AthleteManagement>[] = [
    {
      header: 'Nome',
      isTitle: true,
      cell: athlete => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium md:text-sm">{athlete.nome_atleta}</span>
          {athlete.id === currentUserId && (
            <Badge className="border-olimpics-green-primary/20 bg-olimpics-green-primary/10 px-1.5 py-0 text-xs text-olimpics-green-primary">
              Eu
            </Badge>
          )}
          {athlete.numero_identificador && (
            <span className="text-xs text-muted-foreground">#{athlete.numero_identificador}</span>
          )}
        </div>
      ),
    },
    {
      header: 'Pagamento',
      cell: athlete => (
        <Badge className={cn('text-xs capitalize', getStatusBadgeStyle(athlete.status_pagamento))}>
          {athlete.status_pagamento}
        </Badge>
      ),
    },
    {
      header: 'Modalidades',
      stacked: true,
      cell: athlete => (
        <div className="flex flex-wrap gap-1">
          {athlete.modalidades.length === 0 && <span className="text-muted-foreground">Nenhuma</span>}
          {athlete.modalidades.slice(0, 3).map(mod => (
            <Badge
              key={mod.id}
              variant="outline"
              className={cn('px-1.5 py-0 text-xs', getStatusBadgeStyle(mod.status))}
            >
              {mod.modalidade}
            </Badge>
          ))}
          {athlete.modalidades.length > 3 && (
            <Badge variant="outline" className="px-1.5 py-0 text-xs">
              +{athlete.modalidades.length - 3}
            </Badge>
          )}
        </div>
      ),
    },
    {
      header: 'Filial',
      className: 'text-sm text-muted-foreground',
      cell: athlete => athlete.filial_nome,
    },
  ];

  return (
    <>
      <div className="md:overflow-hidden md:rounded-xl md:border">
        <ResponsiveTable
          columns={columns}
          rows={athletes}
          rowKey={athlete => athlete.id}
          onRowClick={athlete => setSelectedAthleteId(athlete.id)}
          rowClassName={athlete => cn(
            'transition-colors md:hover:bg-muted/40',
            athlete.id === currentUserId && 'bg-olimpics-green-primary/5',
          )}
          headerClassName="bg-muted/40"
        />
      </div>

      {/* Dialog de detalhe — reutiliza AthleteRegistrationCard com controle externo */}
      {selectedAthleteId && (() => {
        const athlete = athletes.find(a => a.id === selectedAthleteId)!;
        return (
          <AthleteRegistrationCard
            key={athlete.id}
            registration={athlete}
            onStatusChange={onStatusChange}
            onPaymentStatusChange={onPaymentStatusChange}
            isCurrentUser={athlete.id === currentUserId}
            readOnly={readOnly}
            eventId={eventId}
            enrollmentType={enrollmentType}
            dialogOpen={true}
            onDialogOpenChange={(open) => { if (!open) setSelectedAthleteId(null); }}
          />
        );
      })()}
    </>
  );
}
