import * as React from "react"
import type { LucideIcon } from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export interface Section {
  value: string
  label: string
  icon: LucideIcon
  content: React.ReactNode
}

interface SectionTabsProps {
  sections: Section[]
  value: string
  onValueChange: (value: string) => void
  listClassName?: string
  triggerClassName?: string
}

/**
 * Seções de um painel. No computador são abas; no celular viram um seletor de
 * largura inteira, porque dez abas não cabem sem abreviar o nome.
 */
export function SectionTabs({ sections, value, onValueChange, listClassName, triggerClassName }: SectionTabsProps) {
  const isMobile = useIsMobile()
  const labelId = React.useId()

  return (
    <Tabs value={value} onValueChange={onValueChange} className="w-full max-w-full">
      {isMobile ? (
        <div className="mb-4 space-y-1.5">
          <p id={labelId} className="text-sm font-medium text-muted-foreground">Escolha a seção</p>
          <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger
              data-section-select
              aria-labelledby={labelId}
              className="border-2 border-primary/40 bg-card font-semibold text-foreground"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sections.map(({ value: sectionValue, label, icon: Icon }) => (
                <SelectItem key={sectionValue} value={sectionValue} className="text-base">
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-5 w-5 shrink-0 text-primary" />
                    {label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <TabsList className={cn("mb-8 inline-flex h-auto w-auto min-w-full gap-1 border-b bg-background p-1", listClassName)}>
            {sections.map(({ value: sectionValue, label, icon: Icon }) => (
              <TabsTrigger
                key={sectionValue}
                value={sectionValue}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-none px-3 py-2 text-sm font-medium data-[state=active]:border-b-2 data-[state=active]:border-olimpics-green-primary",
                  triggerClassName
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      )}

      {sections.map(({ value: sectionValue, label, content }) => (
        <TabsContent
          key={sectionValue}
          value={sectionValue}
          className="mt-4 sm:mt-6"
          {...(isMobile && { "aria-labelledby": undefined, "aria-label": label })}
        >
          {content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
