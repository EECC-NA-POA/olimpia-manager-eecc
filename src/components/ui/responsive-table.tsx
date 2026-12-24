import * as React from "react"
import { ChevronRight } from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { t } from '@/i18n/t';

export interface ResponsiveColumn<T> {
  header: string
  cell: (row: T) => React.ReactNode
  /** Classe da coluna na tabela do computador */
  className?: string
  /** No cartão do celular, vira o título em vez de "rótulo: valor" */
  isTitle?: boolean
  /** No cartão do celular, ocupa a largura toda, abaixo do rótulo (campos, listas) */
  stacked?: boolean
}

interface ResponsiveTableProps<T> {
  columns: ResponsiveColumn<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string | false | undefined
  tableClassName?: string
  headerClassName?: string
}

/** Tabela no computador, cartões no celular. As colunas são descritas uma vez só. */
export function ResponsiveTable<T>(props: ResponsiveTableProps<T>) {
  return useIsMobile() ? <Cards {...props} /> : <DesktopTable {...props} />
}

function DesktopTable<T>({ columns, rows, rowKey, onRowClick, rowClassName, tableClassName, headerClassName }: ResponsiveTableProps<T>) {
  return (
    <Table className={tableClassName}>
      <TableHeader>
        <TableRow className={headerClassName}>
          {columns.map(column => (
            <TableHead key={column.header} className={column.className}>{column.header}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow
            key={rowKey(row, index)}
            onClick={onRowClick && (() => onRowClick(row))}
            className={cn(onRowClick && "cursor-pointer", rowClassName?.(row))}
          >
            {columns.map(column => (
              <TableCell key={column.header} className={column.className}>{column.cell(row)}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Cards<T>({ columns, rows, rowKey, onRowClick, rowClassName }: ResponsiveTableProps<T>) {
  const title = columns.find(column => column.isTitle)
  const fields = columns.filter(column => column !== title)

  return (
    <ul className="space-y-3">
      {rows.map((row, index) => (
        <li key={rowKey(row, index)} className={cn("rounded-xl border bg-card p-4", rowClassName?.(row))}>
          {title && <div className="text-base font-semibold text-foreground">{title.cell(row)}</div>}
          <dl className="mt-2 space-y-2 text-sm">
            {fields.map(column => (
              <div
                key={column.header}
                className={column.stacked ? "space-y-1.5" : "flex items-center justify-between gap-4"}
              >
                <dt className="shrink-0 text-muted-foreground">{column.header}</dt>
                <dd className={cn("min-w-0 break-words text-foreground", !column.stacked && "text-right")}>
                  {column.cell(row)}
                </dd>
              </div>
            ))}
          </dl>
          {onRowClick && (
            <button
              type="button"
              onClick={() => onRowClick(row)}
              className="mt-3 flex min-h-[var(--tap-min)] w-full items-center justify-center gap-1 rounded-md border bg-background text-sm font-medium text-primary"
            >
              {t('Ver detalhes')}
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
