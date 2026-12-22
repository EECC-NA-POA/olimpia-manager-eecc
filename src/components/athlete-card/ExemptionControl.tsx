import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import { formatToCurrency } from '@/utils/formatters';
import type { AthletePayment } from './hooks/useAthletePayment';
import { usePerson } from './hooks/usePerson';

interface ExemptionControlProps {
  athleteName: string;
  payment: AthletePayment | null | undefined;
  isExempt: boolean;
  isSaving: boolean;
  /** Recebe o motivo, ou `null` para retirar */
  onChange: (reason: string | null) => Promise<unknown>;
}

export function ExemptionControl({ athleteName, payment, isExempt, isSaving, onChange }: ExemptionControlProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [reason, setReason] = useState('');
  const { data: grantedBy } = usePerson(isExempt ? payment?.isento_por : null);

  const close = () => {
    setIsAsking(false);
    setReason('');
  };
  // Se falhar, a janela continua aberta com o motivo já escrito
  const handleConfirm = () => onChange(isExempt ? null : reason.trim()).then(close, () => undefined);

  return (
    <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3 sm:p-4">
      {isExempt ? (
        <div className="space-y-1 text-sm text-blue-900">
          <p className="font-medium">Isento: não precisa pagar a taxa.</p>
          {grantedBy && <p>Isenção dada por {grantedBy.nome_completo}.</p>}
          {payment?.isento_justificativa && <p className="break-words">Motivo: {payment.isento_justificativa}</p>}
        </div>
      ) : (
        <p className="text-sm text-blue-900">Se a pessoa não precisa pagar a taxa, dê a isenção.</p>
      )}
      <Button variant="outline" className="w-full bg-background sm:w-auto" onClick={() => setIsAsking(true)}>
        {isExempt ? 'Tirar isenção' : 'Dar isenção'}
      </Button>

      {isAsking && isExempt && (
        <ConfirmDialog
          title="Tirar a isenção?"
          description={`${athleteName} volta a ter o pagamento${payment?.valor ? ` de ${formatToCurrency(payment.valor)}` : ''} em aberto.`}
          confirmLabel="Tirar isenção"
          destructive
          isSaving={isSaving}
          onConfirm={handleConfirm}
          onClose={close}
        />
      )}
      {isAsking && !isExempt && (
        <ConfirmDialog
          title="Dar isenção?"
          description={`${athleteName} não vai precisar pagar a taxa. Fica registrado que foi você quem deu a isenção.`}
          confirmLabel="Dar isenção"
          isSaving={isSaving}
          confirmDisabled={!reason.trim()}
          onConfirm={handleConfirm}
          onClose={close}
        >
          <div className="space-y-2">
            <label htmlFor="exemption-reason" className="text-sm font-medium">Motivo da isenção</label>
            <Textarea
              id="exemption-reason"
              value={reason}
              onChange={event => setReason(event.target.value)}
              placeholder="Ex.: já pagou a taxa internacional"
              rows={3}
            />
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
