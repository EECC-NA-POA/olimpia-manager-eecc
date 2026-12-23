import type { ReactNode } from "react"
import { Check, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"

export interface Choice<T extends string> {
  value: T
  label: string
  hint?: ReactNode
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
          className={cn("flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left", optionClass(choice.value === value))}
        >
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
  options: { value: string; label: string; hint?: string }[]
  selected: string[]
  onToggle: (value: string, isOn: boolean) => void
  label: string
}

/** Marcar várias: a linha inteira liga e desliga */
export const ToggleList = ({ options, selected, onToggle, label }: ToggleListProps) => (
  <div role="group" aria-label={label} className="space-y-2">
    {options.map(({ value, label: text, hint }) => {
      const isOn = selected.includes(value)
      return (
        <button
          key={value}
          type="button"
          aria-pressed={isOn}
          onClick={() => onToggle(value, !isOn)}
          className={cn("flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left", optionClass(isOn))}
        >
          <span
            aria-hidden
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded border-2",
              isOn ? "border-primary bg-primary text-primary-foreground" : "border-input"
            )}
          >
            {isOn && <Check className="h-4 w-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-base font-medium">{text}</span>
            {hint && <span className="block text-sm text-gray-700">{hint}</span>}
          </span>
        </button>
      )
    })}
  </div>
)
