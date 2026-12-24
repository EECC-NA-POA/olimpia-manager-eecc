import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import { formatToCurrency } from '@/utils/formatters';
import { bit, t } from '@/i18n/t';

interface ExemptionDialogProps {
  athleteName: string;
  amount: number;
  isExempt: boolean;
  isSaving: boolean;
  /** Recebe o motivo, ou `null` para tirar */
  onConfirm: (reason: string | null) => void;
  onClose: () => void;
}

/** Dá a isenção, com o motivo, ou tira a de quem já tem */
export function ExemptionDialog({ athleteName, amount, isExempt, onConfirm, ...props }: ExemptionDialogProps) {
  const [reason, setReason] = useState('');

  if (isExempt) {
    return (
      <ConfirmDialog
        title={t('Tirar a isenção?')}
        description={t`${athleteName} volta a ter o pagamento${amount ? bit` de ${formatToCurrency(amount)}` : bit``} em aberto.`}
        confirmLabel={t('Tirar isenção')}
        destructive
        onConfirm={() => onConfirm(null)}
        {...props}
      />
    );
  }

  return (
    <ConfirmDialog
      title={t('Dar isenção?')}
      description={t`${athleteName} não vai precisar pagar a taxa. Fica registrado que foi você quem deu a isenção.`}
      confirmLabel={t('Dar isenção')}
      confirmDisabled={!reason.trim()}
      onConfirm={() => onConfirm(reason.trim())}
      {...props}
    >
      <div className="space-y-2">
        <label htmlFor="exemption-reason" className="text-sm font-medium">{t('Motivo da isenção (obrigatório)')}</label>
        <Textarea
          id="exemption-reason"
          value={reason}
          onChange={event => setReason(event.target.value)}
          placeholder={t('Ex.: já pagou a taxa internacional')}
          rows={3}
        />
      </div>
    </ConfirmDialog>
  );
}
