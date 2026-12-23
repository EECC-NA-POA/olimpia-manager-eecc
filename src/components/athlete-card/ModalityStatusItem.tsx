import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { AthleteManagement, AthleteModality } from '@/lib/api';
import { getModalityStatusDisplay, isActiveEnrollment, isPaymentSettled, normalizeStatus } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';
import { useUpdateModalityStatus } from './hooks/useAthleteUpdates';

const STATUSES = ['pendente', 'confirmado', 'rejeitado', 'cancelado'];
const REQUIRES_REASON = ['pendente', 'cancelado'];

const ENROLLED_BY: Record<string, string> = { organizador: 'organização', delegacao: 'delegação' };

const getEnrolledBy = ({ tipo_inscricao, inscrito_por_nome }: AthleteModality) => {
  if (!tipo_inscricao) return 'próprio atleta';
  const origin = ENROLLED_BY[tipo_inscricao] ?? tipo_inscricao;
  return inscrito_por_nome ? `${inscrito_por_nome} (${origin})` : origin;
};

interface ModalityStatusItemProps {
  athlete: AthleteManagement;
  modality: AthleteModality;
  readOnly: boolean;
}

/** Uma inscrição em modalidade: escolhe a situação e, quando pede motivo, ele abre ali mesmo */
export function ModalityStatusItem({ athlete, modality, readOnly }: ModalityStatusItemProps) {
  const reasonId = useId();
  const [chosenStatus, setChosenStatus] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [isAskingUnpaid, setIsAskingUnpaid] = useState(false);
  const updateStatus = useUpdateModalityStatus();

  const savedStatus = normalizeStatus(modality.status);
  const display = getModalityStatusDisplay(savedStatus);
  const isReasonRequired = !!chosenStatus && REQUIRES_REASON.includes(chosenStatus);

  const close = () => {
    setChosenStatus(null);
    setReason('');
    setIsAskingUnpaid(false);
  };
  const save = (status: string, reasonText: string) =>
    updateStatus.mutate({ id: modality.id, status, reason: reasonText }, { onSuccess: close });

  const handleStatusChange = (status: string) => {
    if (status === savedStatus) return close();
    if (status === 'confirmado') {
      close();
      if (isPaymentSettled(athlete.status_pagamento)) save(status, '');
      else setIsAskingUnpaid(true);
      return;
    }
    setChosenStatus(status);
  };

  return (
    <li className="space-y-3 rounded-lg border p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="min-w-0 break-words font-semibold">{modality.modalidade}</h4>
        <Badge variant="outline" className={cn('border-transparent', display.className)}>{display.label}</Badge>
      </div>
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>Inscrição feita por: {getEnrolledBy(modality)}</p>
        {!isActiveEnrollment(savedStatus) && modality.justificativa_status && (
          <p className="break-words">Motivo: {modality.justificativa_status}</p>
        )}
      </div>

      {!readOnly && (
        <Select
          value={(updateStatus.isPending ? updateStatus.variables.status : chosenStatus) ?? savedStatus}
          onValueChange={handleStatusChange}
          disabled={updateStatus.isPending}
        >
          <SelectTrigger aria-label={`Mudar a situação de ${modality.modalidade}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map(status => (
              <SelectItem key={status} value={status}>{getModalityStatusDisplay(status).label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {isAskingUnpaid && (
        <ConfirmDialog
          title="Aprovar sem pagamento confirmado?"
          description={`O pagamento de ${athlete.nome_atleta} ainda não foi confirmado. Vai aprovar: ${modality.modalidade}.`}
          confirmLabel="Aprovar mesmo assim"
          isSaving={updateStatus.isPending}
          onConfirm={() => save('confirmado', '')}
          onClose={close}
        />
      )}

      {!readOnly && chosenStatus && (
        <div className="space-y-2">
          <label htmlFor={reasonId} className="text-sm font-medium">
            Motivo {isReasonRequired ? '(obrigatório)' : '(opcional)'}
          </label>
          <Textarea
            id={reasonId}
            rows={2}
            value={reason}
            disabled={updateStatus.isPending}
            onChange={event => setReason(event.target.value)}
            placeholder="Escreva o motivo em poucas palavras"
          />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" disabled={updateStatus.isPending} onClick={close}>
              Voltar
            </Button>
            <Button
              className="flex-1 sm:flex-none"
              disabled={updateStatus.isPending || (isReasonRequired && !reason.trim())}
              onClick={() => save(chosenStatus, reason.trim())}
            >
              {updateStatus.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
