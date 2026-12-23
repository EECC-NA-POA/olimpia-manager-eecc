import { type ComponentProps, type ReactNode, useId } from "react"

import { cn } from "@/lib/utils"
import { Input } from "./input"
import { Label } from "./label"

interface TextFieldProps extends Omit<ComponentProps<typeof Input>, "onChange"> {
  label: string
  /** A pergunta da janela já diz o que é: o nome do campo fica só para o leitor de tela */
  hideLabel?: boolean
  hint?: ReactNode
  error?: string | false
  onChange: (value: string) => void
}

export function TextField({ label, hideLabel, hint, error, onChange, ...props }: TextFieldProps) {
  const id = useId()

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className={cn(hideLabel && "sr-only")}>{label}</Label>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
        onChange={event => onChange(event.target.value)}
        {...props}
      />
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  )
}
