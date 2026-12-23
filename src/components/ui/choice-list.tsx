import { Check, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"

export interface Choice<T extends string> {
  value: T
  label: string
  hint?: string
}

interface ChoiceListProps<T extends string> {
  choices: Choice<T>[]
  value: T | null | undefined
  /** Também dispara ao tocar na opção que já estava marcada */
  onPick: (value: T) => void
  label: string
  /** Tocar só marca, e um botão grava depois. Sem isto, tocar já segue. */
  isSelection?: boolean
}

/** Pergunta que se responde com um toque: botões grandes, um embaixo do outro. */
export function ChoiceList<T extends string>({ choices, value, onPick, label, isSelection }: ChoiceListProps<T>) {
  return (
    <div role="group" aria-label={label} className="space-y-3">
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onPick(choice.value)}
          className={cn(
            "flex min-h-14 w-full items-center gap-3 rounded-lg border-2 bg-white px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            choice.value === value ? "border-primary bg-primary/10" : "border-input hover:border-primary/60"
          )}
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
