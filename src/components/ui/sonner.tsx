import { Toaster as Sonner } from "sonner"

import { useIsMobile } from "@/hooks/use-mobile"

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
      containerAriaLabel="Avisos"
      className="toaster group"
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
