import { Minus, Plus } from "lucide-react"
import { bit, t } from '@/i18n/t';

interface StepperProps {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  /** De quanto em quanto muda a cada toque */
  step?: number
  /** O que está sendo contado: "Raias" */
  label: string
  /** Embaixo do número: "raias" */
  unit?: string
  /** Como escrever o número: "1,05 m" */
  format?: (value: number) => string
}

const buttonClass =
  "flex h-14 w-16 shrink-0 touch-manipulation items-center justify-center rounded-lg border-2 border-input bg-white transition-colors hover:border-primary/60 active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-40"

/** Quantidade pequena, com menos e mais: o desenho em cima muda a cada toque */
export const Stepper = ({ value, onChange, min, max, step = 1, label, unit, format = String }: StepperProps) => (
  <div role="group" aria-label={label} className="flex items-center gap-3">
    <button type="button" aria-label={t`Menos ${unit ?? bit``}`.trim()} disabled={value - step < min} onClick={() => onChange(value - step)} className={buttonClass}>
      <Minus className="h-7 w-7" strokeWidth={3} aria-hidden />
    </button>
    <p className="min-w-0 flex-1 text-center" aria-live="polite">
      <span className="block font-display text-[34px] font-bold leading-8 tabular-nums">{format(value)}</span>
      {unit && <span className="block text-sm leading-4">{unit}</span>}
    </p>
    <button type="button" aria-label={t`Mais ${unit ?? bit``}`.trim()} disabled={value + step > max} onClick={() => onChange(value + step)} className={buttonClass}>
      <Plus className="h-7 w-7" strokeWidth={3} aria-hidden />
    </button>
  </div>
)
