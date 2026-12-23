import { type ReactNode, useRef, useState } from "react"
import { ChevronRight } from "lucide-react"

import { Pager } from "@/components/dashboard/components/Pager"
import { cn } from "@/lib/utils"

const rowClass =
  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"

const listClass = "divide-y overflow-hidden rounded-xl border bg-card"

interface RowListProps<T> {
  /** A primeira é o título da linha. No celular, as outras ficam embaixo dele. */
  columns: { header: string; cell: (row: T) => ReactNode; className?: string }[]
  /** Larguras das colunas no computador, como "md:grid-cols-[2fr_1fr]" */
  gridClassName: string
  rows: T[]
  rowKey: (row: T) => string
  onPick: (row: T) => void
  label: string
  pageSize: number
}

/**
 * Lista em que a linha inteira é o botão: abre com um toque ou pelo teclado.
 * Quem filtra passa o filtro em `key`, para voltar à primeira página.
 */
export function RowList<T>({ columns, gridClassName, rows, rowKey, onPick, label, pageSize }: RowListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const [chosenPage, setChosenPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(chosenPage, totalPages)

  const goToPage = (newPage: number) => {
    setChosenPage(newPage)
    listRef.current?.scrollIntoView({ block: "start" })
  }

  return (
    <div ref={listRef} className="scroll-mt-[calc(var(--shell-top)+1rem)] space-y-4">
      <div>
        <div aria-hidden className={cn("grid gap-4 pb-2 pl-4 pr-12 text-sm font-medium text-muted-foreground", gridClassName, "max-md:hidden")}>
          {columns.map(({ header }) => <span key={header}>{header}</span>)}
        </div>
        <ul aria-label={label} className={listClass}>
          {rows.slice((page - 1) * pageSize, page * pageSize).map(row => (
            <li key={rowKey(row)}>
              <button type="button" onClick={() => onPick(row)} className={cn(rowClass, "min-h-16")}>
                <span className={cn("grid min-w-0 flex-1 gap-x-4 gap-y-0.5 md:items-center", gridClassName)}>
                  {columns.map(({ header, cell, className }, index) => (
                    <span
                      key={header}
                      className={cn("block min-w-0 break-words", index === 0 ? "text-base font-semibold" : "text-sm text-muted-foreground", className)}
                    >
                      {cell(row)}
                    </span>
                  ))}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Pager page={page} totalPages={totalPages} onChange={goToPage} />
    </div>
  )
}

export const AnswerRows = ({ children }: { children: ReactNode }) => <ul className={listClass}>{children}</ul>

interface AnswerRowProps {
  label: string
  value?: ReactNode
  /** O que aparece, em laranja, quando ainda não há resposta */
  emptyText?: string
  onEdit: () => void
}

/** Uma resposta. Tocar em qualquer ponto da linha abre a pergunta dela. */
export const AnswerRow = ({ label, value, emptyText = "Falta preencher", onEdit }: AnswerRowProps) => (
  <li>
    <button type="button" onClick={onEdit} className={cn(rowClass, "min-h-14 py-2.5")}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground"><span className="sr-only">Mudar </span>{label}</span>
        <span className={cn("block whitespace-pre-line break-words text-base", value ? "text-foreground" : "font-medium text-olimpics-orange-strong")}>
          {value || emptyText}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
    </button>
  </li>
)
