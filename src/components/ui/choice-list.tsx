import type { ReactNode } from "react"
import { Check, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"

export interface Choice<T extends string> {
  value: T
  label: string
  hint?: ReactNode
  /** Desenho da opção, antes do texto */
  art?: ReactNode
}

interface ChoiceListProps<T extends string> {
  choices: Choice<T>[]
  value: T | null | undefined
  /** Também dispara ao tocar na opção que já estava marcada */
  onPick: (value: T) => void
  label: string
  /** Tocar só marca, e um botão grava depois. Sem isto, tocar já segue. */
  isSelection?: boolean
  className?: string
}

const optionClass = (isOn: boolean) => cn(
  "rounded-lg border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  isOn ? "border-primary bg-primary/10" : "border-input bg-white hover:border-primary/60"
)

/** Pergunta que se responde com um toque: botões grandes, um embaixo do outro. */
export function ChoiceList<T extends string>({ choices, value, onPick, label, isSelection, className }: ChoiceListProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-1 gap-3", className)}>
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onPick(choice.value)}
          className={cn("flex min-h-14 w-full items-center gap-3 py-3 pr-4 text-left", choice.art ? "pl-3" : "pl-4", optionClass(choice.value === value))}
        >
          {choice.art}
          <span className="min-w-0 flex-1">
            <span className="block break-words text-base font-semibold">{choice.label}</span>
            {choice.hint && <span className="mt-0.5 block text-sm text-gray-700">{choice.hint}</span>}
          </span>
          {isSelection
            ? choice.value === value && <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            : <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
        </button>
      ))}
    </div>
  )
}

interface ChoiceGridProps<T extends string> {
  choices: Choice<T>[]
  value: T | null | undefined
  onPick: (value: T) => void
  label: string
  /** Três por linha, para nome curto */
  isDense?: boolean
}

/** Muitas opções que se reconhecem pelo desenho: duas por linha, sem rolar a tela */
export function ChoiceGrid<T extends string>({ choices, value, onPick, label, isDense }: ChoiceGridProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-2 gap-2", isDense && "min-[350px]:grid-cols-3")}>
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onPick(choice.value)}
          className={cn("flex min-h-20 flex-col overflow-hidden text-left", optionClass(choice.value === value))}
        >
          {choice.art}
          <span className={cn("flex flex-1 flex-col justify-center py-1.5", isDense ? "px-1.5" : "px-2.5")}>
            {/* Em três colunas, a palavra comprida aperta para não partir no meio no celular estreito */}
            <span className={cn("block break-words font-semibold leading-tight", isDense ? "text-sm" : "text-[15px]", isDense && /\S{10}/.test(choice.label) && "max-[389px]:text-[13px] max-[389px]:tracking-tight")}>{choice.label}</span>
            {choice.hint && <span className="mt-0.5 block text-xs text-gray-700">{choice.hint}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

interface NumberChoiceProps {
  numbers: number[]
  value: number
  onPick: (value: number) => void
  label: string
}

/** Quantidade pequena: um toque no número, sem abrir o teclado */
export const NumberChoice = ({ numbers, value, onPick, label }: NumberChoiceProps) => (
  <div role="group" aria-label={label} className="grid grid-cols-3 gap-3">
    {numbers.map(number => (
      <button
        key={number}
        type="button"
        aria-pressed={number === value}
        onClick={() => onPick(number)}
        className={cn("min-h-14 text-xl font-semibold", optionClass(number === value))}
      >
        {number}
      </button>
    ))}
  </div>
)

interface ToggleListProps {
  /** `share`: a parte do todo que a opção vale, de 0 a 1. A linha se enche até ali. */
  options: { value: string; label: string; hint?: string; share?: number }[]
  selected: string[]
  onToggle: (value: string, isOn: boolean) => void
  label: string
}

/** Marcar várias: a linha inteira liga e desliga */
export const ToggleList = ({ options, selected, onToggle, label }: ToggleListProps) => (
  <div role="group" aria-label={label} className="space-y-2">
    {options.map(({ value, label: text, hint, share }) => {
      const isOn = selected.includes(value)
      return (
        <button
          key={value}
          type="button"
          aria-pressed={isOn}
          onClick={() => onToggle(value, !isOn)}
          className={cn("relative flex min-h-12 w-full items-center gap-3 overflow-hidden px-4 py-2 text-left", optionClass(isOn && share === undefined), share !== undefined && isOn && "border-primary")}
        >
          {share !== undefined && <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/15 transition-[width]" style={{ width: `${share * 100}%` }} />}
          <span
            aria-hidden
            className={cn(
              "relative flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 bg-white",
              isOn ? "border-primary bg-primary text-primary-foreground" : "border-input"
            )}
          >
            {isOn && <Check className="h-4 w-4" />}
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block break-words text-base font-medium">{text}</span>
            {hint && <span className="block text-sm text-gray-700">{hint}</span>}
          </span>
          {share !== undefined && <span className="relative font-display text-xl font-bold tabular-nums">{Math.round(share * 100)}%</span>}
        </button>
      )
    })}
  </div>
)
