import { type MouseEvent, useState } from 'react';
import { TargetFace } from '@/components/venue/TargetFace';
import { formatPoints, getShotKeys, getShotValue, type TargetRules } from '@/lib/targets';
import { t } from '@/i18n/t';

interface TargetStageProps {
  rules: TargetRules;
  shots: string[];
  sum: number;
  total: number;
  /** Embaixo está o teclado de números, que é mais alto */
  isTight?: boolean;
  /** Tocaram no desenho: as teclas daquela cor piscam. Nada é lançado. */
  onHint: (keys: string[]) => void;
}

/** O alvo com as flechas desta série. Some em celular baixo, onde a soma e o total ficam ao lado do nome. */
export function TargetStage({ rules, shots, sum, total, isTight, onHint }: TargetStageProps) {
  const [taps, setTaps] = useState(0);
  const { venue, values } = rules;
  const showKeys = (event: MouseEvent<HTMLDivElement>) => {
    const face = event.currentTarget.querySelector('.range-face')!.getBoundingClientRect();
    // O centro do alvo dentro do desenho de 88 x 96
    const x = (event.clientX - face.left) / face.width * 88 - 44;
    const y = (event.clientY - face.top) / face.height * 96 - (venue === 'range' ? 49 : 44);
    const value = Math.ceil(10 - Math.hypot(x, y) / (venue === 'range' ? 3.8 : 4.2));
    const band = Math.ceil(value / 2);
    onHint((getShotKeys(rules) ?? []).filter(key => value >= 1 && value <= 10 && getShotValue(key) > 0 && Math.ceil(getShotValue(key) / 2) === band));
    setTaps(taps + 1);
  };
  return (
    <div className={`range-stage on-${venue ?? 'target'} ${isTight ? 'is-tight' : ''}`}>
      <div className="range-stage-art" onClick={venue === 'target' || venue === 'range' ? showKeys : undefined}>
        <TargetFace venue={venue} shots={shots} values={values} />
      </div>
      <Sums sum={isTight ? null : sum} total={total} />
    </div>
  );
}

/** Sempre à vista: ninguém faz conta de cabeça. Sem `sum`, a soma é o número que o juiz digita. */
export const Sums = ({ sum, total, className = '' }: { sum: number | null; total: number; className?: string }) => (
  <dl className={`range-sums ${className}`}>
    {sum !== null && <div><dt>{t('Soma')}</dt><dd>{formatPoints(sum)}</dd></div>}
    <div><dt>{t('Total')}</dt><dd>{formatPoints(total)}</dd></div>
  </dl>
);
