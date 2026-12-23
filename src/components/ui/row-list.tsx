import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

interface RowListProps {
  /** Um `<li>` por linha. Botão que ocupa a linha usa `focus-visible:ring-inset`, senão o foco é cortado. */
  children: ReactNode
  /** Duas colunas no computador */
  twoColumns?: boolean
  label?: string
}

/** Linhas numa caixa só. A divisória é o vão da grade: em duas colunas não sobra linha dobrada nem buraco. */
export const RowList = ({ children, twoColumns, label }: RowListProps) => (
  <ul
    aria-label={label}
    className={cn(
      "grid gap-px overflow-hidden rounded-xl border bg-border [&>li]:min-w-0 [&>li]:bg-card",
      twoColumns && "md:grid-cols-2 [&>li:last-child:nth-child(odd)]:md:col-span-2"
    )}
  >
    {children}
  </ul>
)
