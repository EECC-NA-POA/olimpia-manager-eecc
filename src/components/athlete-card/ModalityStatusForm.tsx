import { useEffect, useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Textarea } from '@/components/ui/textarea';
import { useBackButton } from '@/hooks/useBackButton';
import { useClosingTap } from '@/hooks/useSingleTap';
import { getModalityStatusDisplay } from '@/lib/athleteStatus';
import { bit, t } from '@/i18n/t';

const STATUSES = ['pendente', 'confirmado', 'rejeitado', 'cancelado'];
const REQUIRES_REASON = ['pendente', 'cancelado'];

interface ModalityStatusFormProps {
  savedStatus: string;
  isSaving: boolean;
  onSave: (status: string, reason: string) => void;
  onClose: () => void;
}

/** Muda a situação de uma inscrição que já teve resposta */
export function ModalityStatusForm({ savedStatus, isSaving, onSave, onClose }: ModalityStatusFormProps) {
  const id = useId();
  const formRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const isReasonRequired = !!status && REQUIRES_REASON.includes(status);
  useBackButton(1, () => { if (!isSaving) onClose(); });
  useClosingTap();

  // A última modalidade abre abaixo do fim da janela
  useEffect(() => {
    formRef.current?.scrollIntoView({ block: 'nearest' });
  }, [status]);

  return (
    <div ref={formRef} className="scroll-m-4 space-y-3 rounded-xl bg-muted/50 p-3">
      <p className="font-medium">{t('Qual é a situação?')}</p>
      <ChoiceList
        label={t('Situação')}
        isSelection
        choices={STATUSES.filter(value => value !== savedStatus).map(value => ({ value, label: getModalityStatusDisplay(value).label }))}
        value={status}
        onPick={setStatus}
      />
      {status && status !== 'confirmado' && (
        <div className="space-y-2">
          <label htmlFor={id} className="text-sm font-medium">{t`Motivo ${isReasonRequired ? bit`(obrigatório)` : bit`(opcional)`}`}</label>
          <Textarea
            id={id}
            rows={2}
            value={reason}
            disabled={isSaving}
            onChange={event => setReason(event.target.value)}
            placeholder={t('Escreva o motivo em poucas palavras')}
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button variant="outline" disabled={isSaving} onClick={onClose}>{t('Voltar')}</Button>
        {status && (
          <Button disabled={isSaving || (isReasonRequired && !reason.trim())} onClick={() => onSave(status, reason.trim())}>
            {isSaving && <Loader2 className="animate-spin" />}
            {t('Salvar')}
          </Button>
        )}
      </div>
    </div>
  );
}
