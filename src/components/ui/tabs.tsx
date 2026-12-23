import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

/**
 * Troca entre 2 a 4 opções da mesma tela: todas à vista, grandes, com a
 * contagem quando existir. As classes servem também para trocas feitas de links.
 */
export const switchListClass =
  "grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-olimpics-green-deep/10 p-1 text-base sm:inline-grid sm:auto-cols-auto"

export const switchItemClass =
  "flex min-h-14 min-w-0 flex-col items-center justify-center hyphens-auto break-words rounded-lg px-1.5 py-1.5 text-center font-semibold leading-tight text-olimpics-green-deep transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-[current=page]:bg-olimpics-green-deep aria-[current=page]:text-white data-[state=active]:bg-olimpics-green-deep data-[state=active]:text-white motion-reduce:transition-none sm:min-h-12 sm:flex-row sm:gap-2.5 sm:px-6"

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List ref={ref} className={cn(switchListClass, className)} {...props} />
))
TabsList.displayName = TabsPrimitive.List.displayName

interface TabsTriggerProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  count?: number
}

const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, TabsTriggerProps>(
  ({ className, count, children, ...props }, ref) => (
    <TabsPrimitive.Trigger ref={ref} className={cn(switchItemClass, className)} {...props}>
      {count !== undefined && <span className="font-display text-[1.75rem] leading-none sm:order-last sm:text-2xl">{count}</span>}
      {children}
    </TabsPrimitive.Trigger>
  )
)
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-5 rounded-lg ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4",
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
