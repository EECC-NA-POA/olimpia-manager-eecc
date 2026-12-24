import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"

import { useBackButton } from "@/hooks/useBackButton"
import { DOUBLE_TAP_MS, ignoreSecondTap } from "@/hooks/useSingleTap"
import { cn } from "@/lib/utils"
import { scrollToFirstError } from "@/lib/utils/scrollToFirstError"
import { Button } from "./button"
import { ConfirmDialog } from "./confirm-dialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./dialog"
import { t } from '@/i18n/t';

interface QuestionDialogProps {
  title: string
  description?: ReactNode
  children: ReactNode
  /** Qual pergunta da janela está aberta, a partir de 0 */
  step?: number
  /** Volta para a pergunta anterior. Na primeira, "Voltar" fecha a janela. */
  onBack?: () => void
  onClose: () => void
  /** Fechar agora apagaria a resposta: pergunta antes */
  isDirty?: boolean
  isSaving?: boolean
  /** Sem ele, a resposta é o próprio toque na lista */
  submitLabel?: string
  onSubmit?: () => void
  closeLabel?: string
}

/** Uma pergunta por vez, com os botões sempre à vista. O campo com `data-autofocus`, nele ou em volta, já abre pronto para digitar. */
export function QuestionDialog({
  title, description, children, step = 0, onBack, onClose, isDirty, isSaving, submitLabel, onSubmit, closeLabel = t('Voltar'),
}: QuestionDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusedStep = useRef(step)
  const lastSubmit = useRef(performance.now())
  const [isLeaving, setIsLeaving] = useState(false)

  // O segundo toque de um toque duplo cairia no botão desta pergunta, ou da seguinte
  const isDoubleTap = () => performance.now() - lastSubmit.current < DOUBLE_TAP_MS

  const leave = () => {
    if (isSaving) return
    if (isDirty) setIsLeaving(true)
    else onClose()
  }
  const goBack = () => {
    if (isDoubleTap()) return
    if (step > 0 && onBack && !isSaving) onBack()
    else leave()
  }
  useBackButton(step + 1, goBack)

  const focusQuestion = () => {
    const field = contentRef.current?.querySelector<HTMLElement>("[data-autofocus]:not(div), [data-autofocus] input")
    contentRef.current?.scrollTo(0, 0)
    ;(field ?? titleRef.current)?.focus({ preventScroll: true })
  }
  // A primeira pergunta ganha o foco em `onOpenAutoFocus`: antes disso a janela ainda não sabe quem a abriu
  useEffect(() => {
    if (focusedStep.current === step) return
    focusedStep.current = step
    ignoreSecondTap()
    focusQuestion()
  }, [step])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (isSaving || isDoubleTap()) return
    lastSubmit.current = performance.now()
    onSubmit?.()
    scrollToFirstError(formRef.current)
  }

  // "Buscar" no teclado do celular só fecha o teclado: não é a resposta da pergunta
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const field = event.target as HTMLElement
    if (event.key !== "Enter" || !field.matches("[type=search]")) return
    event.preventDefault()
    field.blur()
  }

  return (
    <>
      <Dialog open inHistory onOpenChange={open => { if (!open) leave() }}>
        <DialogContent ref={contentRef} className="max-w-lg" onOpenAutoFocus={event => { event.preventDefault(); focusQuestion() }}>
          <DialogHeader>
            <DialogTitle ref={titleRef} tabIndex={-1} className="break-words leading-snug outline-none">{title}</DialogTitle>
            <DialogDescription className={cn("break-words", !description && "sr-only")}>{description ?? t('Responda e continue.')}</DialogDescription>
          </DialogHeader>

          <form ref={formRef} noValidate onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
            {children}
            <DialogFooter className="sticky -bottom-6 z-10 -mx-6 -mb-6 border-t bg-background px-6 pb-6 pt-3">
              <Button type="button" variant="outline" disabled={isSaving} onClick={goBack}>{closeLabel}</Button>
              {submitLabel && (
                <Button type="submit" className="h-auto whitespace-normal" disabled={isSaving}>
                  {isSaving && <Loader2 className="animate-spin" />}
                  {submitLabel}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {isLeaving && (
        <ConfirmDialog
          title={t('Sair sem salvar?')}
          description={t('O que você já respondeu aqui será perdido.')}
          confirmLabel={t('Sair sem salvar')}
          cancelLabel={t('Continuar respondendo')}
          destructive
          onConfirm={onClose}
          onClose={() => setIsLeaving(false)}
        />
      )}
    </>
  )
}
