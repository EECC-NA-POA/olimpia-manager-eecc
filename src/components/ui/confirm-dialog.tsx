import * as React from "react"
import { Loader2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useBackButton } from "@/hooks/useBackButton"

interface ConfirmDialogProps {
  title: string
  description: React.ReactNode
  /** Diz o que acontece ("Cancelar pagamento"), nunca só "Sim" ou "OK" */
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  isSaving?: boolean
  confirmDisabled?: boolean
  onConfirm: () => void
  onClose: () => void
  /** O voltar do celular fecha só a pergunta. Sem isto quando confirmar leva para outra tela. */
  closesOnBack?: boolean
  /** Campos extras, como o motivo */
  children?: React.ReactNode
}

/** Confirmação antes de uma ação. Quem usa monta o componente só enquanto a pergunta está aberta. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Voltar",
  destructive,
  isSaving = false,
  confirmDisabled,
  onConfirm,
  onClose,
  closesOnBack,
  children,
}: ConfirmDialogProps) {
  const lastTap = React.useRef(performance.now())
  useBackButton(closesOnBack ? 1 : 0, () => { if (!isSaving) onClose() })

  // O segundo toque de um toque duplo confirmaria sem a pessoa ler, ou mandaria duas vezes
  const handleConfirm = () => {
    if (performance.now() - lastTap.current < 400) return
    lastTap.current = performance.now()
    onConfirm()
  }

  return (
    <AlertDialog open onOpenChange={open => { if (!open && !isSaving) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSaving}>{cancelLabel}</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={isSaving || confirmDisabled}
            onClick={handleConfirm}
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
