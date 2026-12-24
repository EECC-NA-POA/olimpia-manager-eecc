import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { describeTurn, type PlanText, toSentence } from '@/lib/planText';
import type { BelowProps } from './board';
import { showHour } from '@/i18n/format';
import { t } from '@/i18n/t';

interface TimeFieldProps {
  label: string;
  saved: string;
  isDisabled: boolean;
  onSave: (time: string) => void;
}

/** A roda de horas do celular avisa a cada giro: só vale quando para, ou ao sair do campo */
const SETTLE_MS = 700;

function TimeField({ label, saved, isDisabled, onSave }: TimeFieldProps) {
  const [time, setTime] = useState(saved);
  useEffect(() => { setTime(saved); }, [saved]);
  const save = () => { if (time !== saved) onSave(time); };
  useEffect(() => {
    if (time === saved) return;
    const timer = setTimeout(save, SETTLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time]);
  return (
    <label className="flex min-h-11 items-center justify-between gap-2">
      <span>{label}</span>
      <Input type="time" className="w-[7.5rem] text-base" value={time} disabled={isDisabled} onChange={event => setTime(event.target.value)} onBlur={save} />
    </label>
  );
}

/** A que horas começa cada turno. Sem isto, quem é do último turno chega horas antes. */
export function TurnTimes({ text, plan, canEdit, onChange }: BelowProps & { text: PlanText }) {
  const turns = [...new Set(plan?.places.map(({ heat }) => heat))].sort((a, b) => a - b);
  // Só para consultar, sem hora marcada não há o que mostrar
  if (!plan || turns.length < 2 || (!canEdit && !turns.some(turn => plan.times?.[turn]))) return null;
  const setTime = (turn: number, time: string) => {
    const { [turn]: _old, ...others } = plan.times ?? {};
    const name = toSentence(describeTurn(text, turn));
    onChange({ ...plan, times: time ? { ...others, [turn]: time } : others }, time ? t`${name} às ${showHour(time)}.` : t`${name} sem hora marcada.`);
  };
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="font-semibold">{t`Que horas começa cada ${text.turn.one}?`}</h2>
      <p className="text-sm text-gray-700">{t('Se quiser. Em branco, vale a hora do cronograma.')}</p>
      <div className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-1">
        {turns.map(turn => (
          <TimeField key={turn} label={toSentence(describeTurn(text, turn))} saved={plan.times?.[turn] ?? ''} isDisabled={!canEdit} onSave={time => setTime(turn, time)} />
        ))}
      </div>
    </section>
  );
}
