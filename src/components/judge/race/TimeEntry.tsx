import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FlipTime } from '@/components/venue/FlipTime';
import { digitsToTime, isOdd } from '@/lib/race';
import { describeTime } from '@/lib/scoring';
import { useUnsaved } from '../LauncherShell';
import { MeasureKeypad } from '../MeasureKeypad';
import { bit, t } from '@/i18n/t';

/** 12:34,56 */
const MAX_DIGITS = 6;

interface TimeEntryProps {
  name: string;
  decimals: number;
  /** Os outros tempos da prova, para estranhar um muito diferente */
  others: number[];
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused?: boolean;
  onSave: (time: { ms: number; decimals: number }) => void;
}

/** Digitar o tempo da folha: só os números, a vírgula entra sozinha */
export function TimeEntry({ name, decimals, others, isPaused = false, onSave }: TimeEntryProps) {
  const [digits, setDigits] = useState('');
  const [isDoubtful, setIsDoubtful] = useState(false);
  const ms = digitsToTime(digits, decimals);
  const text = ms === null ? '' : describeTime(ms, decimals);
  const isLeaving = useUnsaved(text);

  const save = () => {
    if (ms === null) return;
    setIsDoubtful(false);
    setDigits('');
    onSave({ ms, decimals });
  };
  const check = () => ms !== null && isOdd(ms, others) ? setIsDoubtful(true) : save();

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex justify-center pb-1 [@media(max-height:620px)]:hidden">
        <FlipTime text={text || describeTime(0, decimals)} />
      </div>
      <MeasureKeypad digits={digits} onChange={setDigits} onEnter={check} isPaused={isPaused || isDoubtful || isLeaving} maxDigits={MAX_DIGITS} />
      {/* Sem número ainda, o botão é a instrução: tem de dar para ler no sol */}
      <Button className="h-auto min-h-14 whitespace-normal text-lg font-bold leading-tight disabled:bg-muted disabled:text-foreground disabled:opacity-100" disabled={ms === null} onClick={check}>
        {text ? t`Salvar ${text}` : digits ? t('Confira o tempo') : t('Digite o tempo, sem vírgula')}
      </Button>
      {isDoubtful && ms !== null && (
        <ConfirmDialog
          title={t`É ${text} mesmo?`}
          description={t`${others.length === 1 ? bit`O outro tempo desta prova é` : bit`Os outros tempos desta prova vão de ${describeTime(Math.min(...others), decimals)} a`} ${describeTime(Math.max(...others), decimals)}. Confira o tempo de ${name}.`}
          confirmLabel={t`É ${text}`}
          cancelLabel={t('Corrigir')}
          onConfirm={save}
          onClose={() => setIsDoubtful(false)}
        />
      )}
    </div>
  );
}
