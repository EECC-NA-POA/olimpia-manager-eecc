import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useBackButton } from '@/hooks/useBackButton';
import { t, tSaved } from '@/i18n/t';

/** Vão para o banco como estão aqui */
const REASONS = [
  'Não vou poder participar',
  'Escolhi a modalidade errada',
  'O horário não dá para mim',
];
const OTHER_REASON = 'Outro motivo';
const MIN_REASON_LENGTH = 3;

interface WithdrawDialogProps {
  modalityName: string;
  isSaving: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export function WithdrawDialog({ modalityName, isSaving, onConfirm, onClose }: WithdrawDialogProps) {
  const [option, setOption] = useState('');
  const [otherReason, setOtherReason] = useState('');

  const reason = option === OTHER_REASON ? otherReason.trim() : option;
  const close = () => { if (!isSaving) onClose(); };
  useBackButton(1, close);

  return (
    <AlertDialog open onOpenChange={open => { if (!open) close(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t`Desistir de ${modalityName}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('Conte o motivo. Só a organização e a sua delegação vão ler.')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <RadioGroup value={option} onValueChange={setOption} aria-label={t('Motivo da desistência')}>
          {[...REASONS, OTHER_REASON].map(text => (
            <Label
              key={text}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 py-2 text-base font-normal leading-snug"
            >
              <RadioGroupItem value={text} />
              {tSaved(text)}
            </Label>
          ))}
        </RadioGroup>

        {option === OTHER_REASON && (
          <Textarea
            aria-label={t('Escreva o motivo')}
            placeholder={t('Escreva o motivo em poucas palavras')}
            value={otherReason}
            onChange={event => setOtherReason(event.target.value)}
            rows={3}
          />
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSaving}>{t('Não, continuar inscrito')}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={reason.length < MIN_REASON_LENGTH || isSaving}
            onClick={() => onConfirm(reason)}
          >
            {isSaving ? t('Enviando...') : t('Sim, desistir')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
