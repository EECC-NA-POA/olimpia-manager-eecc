import { Button } from "@/components/ui/button"
import { t } from '@/i18n/t';

/** Primeiro passo de um formulário que voltou com respostas guardadas */
export const DraftNotice = ({ onRestart }: { onRestart: () => void }) => (
  <div className="rounded-lg bg-muted px-3 pt-2 text-base">
    <p>{t('Você já tinha começado.')}</p>
    <Button type="button" variant="link" className="px-0 text-base" onClick={onRestart}>{t('Começar do zero')}</Button>
  </div>
)
