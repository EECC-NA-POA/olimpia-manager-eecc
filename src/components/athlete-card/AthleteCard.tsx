import { Building2, ChevronRight, MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AthleteManagement } from '@/lib/api';
import { getModalityStatusDisplay, getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { AthleteBadges } from './AthleteBadges';

const BORDERS: Record<string, string> = {
  confirmado: 'border-l-success',
  pendente: 'border-l-warning',
  cancelado: 'border-l-destructive',
  isento: 'border-l-sky-500',
};

interface AthleteCardProps {
  athlete: AthleteManagement;
  isCurrentUser: boolean;
  onOpen: () => void;
}

export function AthleteCard({ athlete, isCurrentUser, onOpen }: AthleteCardProps) {
  const payment = getPaymentStatusDisplay(athlete.status_pagamento);

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-l-4 bg-card p-4 shadow-sm',
        BORDERS[athlete.status_pagamento] ?? 'border-l-border',
        isCurrentUser && 'ring-2 ring-olimpics-orange-primary'
      )}
    >
      <div className="space-y-1.5">
        <h3 className="break-words text-lg font-semibold leading-snug text-foreground">{athlete.nome_atleta}</h3>
        <div className="flex flex-wrap gap-1.5">
          <AthleteBadges athlete={athlete} isCurrentUser={isCurrentUser} />
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Building2 className="h-4 w-4 shrink-0" />
          {athlete.filial_nome || 'Sede não informada'}
        </p>
      </div>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        Pagamento:
        <Badge variant="outline" className={cn('border-transparent', payment.className)}>{payment.label}</Badge>
      </p>

      {athlete.modalidades.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma modalidade</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {athlete.modalidades.map(modality => {
            const status = getModalityStatusDisplay(modality.status);
            return (
              <li key={modality.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 break-words">{modality.modalidade}</span>
                <Badge variant="outline" className={cn('border-transparent', status.className)}>{status.label}</Badge>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-auto flex gap-2 pt-1">
        <Button className="flex-1" onClick={onOpen} aria-label={`Abrir ${athlete.nome_atleta}`}>
          Abrir
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
        {athlete.telefone && (
          <Button asChild variant="outline" className="flex-1">
            <a href={getWhatsAppUrl(athlete.telefone)} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="mr-2 h-4 w-4" />
              WhatsApp
            </a>
          </Button>
        )}
      </div>
    </li>
  );
}
