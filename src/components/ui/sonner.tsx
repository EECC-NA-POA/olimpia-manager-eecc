import type * as React from "react"
import { Toaster as Sonner } from "sonner"

import { useIsMobile } from "@/hooks/use-mobile"
import { t } from '@/i18n/t';

/** Montado UMA vez, em App.tsx. Cada <Toaster /> a mais repete todos os avisos na tela. */
export const Toaster = () => {
  const isMobile = useIsMobile()

  return (
    <Sonner
      theme="light"
      // No alto no celular: embaixo cobriria a barra de navegação
      position={isMobile ? "top-center" : "bottom-right"}
      duration={6000}
      closeButton
      richColors
      containerAriaLabel={t('Avisos')}
      // No tablet a barra de navegação também fica embaixo
      className="toaster group md:max-lg:!bottom-20"
      // As cores da biblioteca são claras demais para ler
      style={{
        "--success-text": "hsl(140 100% 20%)",
        "--warning-text": "hsl(26 90% 27%)",
        "--error-text": "hsl(360 85% 36%)",
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
          closeButton: "tap-area",
        },
      }}
    />
  )
}
