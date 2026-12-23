import { type ReactNode, useEffect, useRef } from "react"
import { CheckCircle2 } from "lucide-react"

/** Fim de um formulário. Recebe o foco para o leitor de tela dizer que deu certo. */
export function DoneTitle({ title, children }: { title: string; children?: ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

  return (
    <div className="space-y-2 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-primary" aria-hidden />
      <h2 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-bold outline-none">{title}</h2>
      {children}
    </div>
  )
}
