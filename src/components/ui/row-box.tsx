import type { ReactNode } from "react"

import { ignoreSecondTap } from "@/hooks/useSingleTap"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { t } from '@/i18n/t';

interface RowBoxProps {
  /** Um `<li>` por linha. Botão que ocupa a linha usa `focus-visible:ring-inset`, senão o foco é cortado. */
  children: ReactNode
  /** Duas colunas no computador */
  twoColumns?: boolean
  label?: string
}

/** Linhas numa caixa só. A divisória é o vão da grade: em duas colunas não sobra linha dobrada nem buraco. */
export const RowBox = ({ children, twoColumns, label }: RowBoxProps) => (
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

interface MoreButtonProps {
  hiddenCount: number
  onClick: () => void
  className?: string
}

/** A lista comprida abre aos poucos. As linhas novas entram no lugar do botão: o segundo toque marcaria uma delas. */
export const MoreButton = ({ hiddenCount, onClick, className }: MoreButtonProps) =>
  hiddenCount > 0 ? (
    <Button type="button" variant="outline" className={cn("w-full text-base", className)} onClick={() => { ignoreSecondTap(); onClick() }}>
      {t`Mostrar mais (${hiddenCount})`}
    </Button>
  ) : null
