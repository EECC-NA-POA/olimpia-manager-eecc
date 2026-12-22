import { Badge } from '@/components/ui/badge';
import { ResponsiveTable, type ResponsiveColumn } from '@/components/ui/responsive-table';
import type { AthleteManagement } from '@/lib/api';
import { getModalityStatusDisplay, getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';

interface AthleteTableProps {
  athletes: AthleteManagement[];
  currentUserId?: string;
  onSelect: (athleteId: string) => void;
}

const MAX_MODALITIES = 3;

export function AthleteTable({ athletes, currentUserId, onSelect }: AthleteTableProps) {
  const columns: ResponsiveColumn<AthleteManagement>[] = [
    {
      header: 'Nome',
      isTitle: true,
      cell: athlete => (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="text-left font-medium hover:underline">{athlete.nome_atleta}</button>
          {athlete.id === currentUserId && <Badge variant="secondary">Você</Badge>}
          {athlete.numero_identificador && (
            <span className="text-xs text-muted-foreground">Nº {athlete.numero_identificador}</span>
          )}
        </div>
      ),
    },
    {
      header: 'Pagamento',
      cell: athlete => {
        const { label, className } = getPaymentStatusDisplay(athlete.status_pagamento);
        return <Badge variant="outline" className={cn('border-transparent', className)}>{label}</Badge>;
      },
    },
    {
      header: 'Modalidades',
      stacked: true,
      cell: ({ modalidades }) => (
        <div className="flex flex-wrap gap-1">
          {modalidades.length === 0 && <span className="text-muted-foreground">Nenhuma</span>}
          {modalidades.slice(0, MAX_MODALITIES).map(modality => {
            const { label, className } = getModalityStatusDisplay(modality.status);
            return (
              <Badge key={modality.id} variant="outline" title={label} className={cn('border-transparent', className)}>
                {modality.modalidade}
                <span className="sr-only">: {label}</span>
              </Badge>
            );
          })}
          {modalidades.length > MAX_MODALITIES && <Badge variant="outline">+{modalidades.length - MAX_MODALITIES}</Badge>}
        </div>
      ),
    },
    { header: 'Sede', className: 'text-muted-foreground', cell: athlete => athlete.filial_nome },
  ];

  return (
    <div className="md:overflow-hidden md:rounded-xl md:border">
      <ResponsiveTable
        columns={columns}
        rows={athletes}
        rowKey={athlete => athlete.id}
        onRowClick={athlete => onSelect(athlete.id)}
        rowClassName={athlete => cn(
          'transition-colors md:hover:bg-muted/40',
          athlete.id === currentUserId && 'bg-olimpics-green-primary/5',
        )}
        headerClassName="bg-muted/40"
      />
    </div>
  );
}
