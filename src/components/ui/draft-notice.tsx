import { Button } from "@/components/ui/button"

/** Primeiro passo de um formulário que voltou com respostas guardadas */
export const DraftNotice = ({ onRestart }: { onRestart: () => void }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-muted py-1 pl-3 text-base">
    Você já tinha começado.
    <Button type="button" variant="link" className="px-3 text-base" onClick={onRestart}>Começar do zero</Button>
  </div>
)
