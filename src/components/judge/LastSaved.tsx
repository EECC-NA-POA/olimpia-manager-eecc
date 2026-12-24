import { Pencil, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { t } from '@/i18n/t';

interface LastSavedProps {
  name: string;
  text: string;
  onUndo?: () => void;
  undoLabel?: string;
  /** "Mesa 4" tem de aparecer inteiro: em tela estreita, quem encurta é o texto */
  keepName?: boolean;
  /** Abre de novo para trocar uma parte, no lugar de desfazer tudo */
  onFix?: () => void;
}

/** Se tudo já subiu, em poucas palavras */
export function useSendStatus(): string {
  const { waiting, refused, isOffline, isStored } = useScoreQueue();
  return waiting.length === 0 ? t('Enviado')
    : refused || !isStored ? t('Falta enviar')
    : isOffline ? t('Guardado, sem internet')
    : t('Enviando...');
}

/** A última marca. Sempre da mesma altura: se o teclado mudasse de lugar, o juiz erraria a tecla. */
export function LastSaved({ name, text, onUndo, undoLabel = t('Desfazer'), keepName, onFix }: LastSavedProps) {
  const status = useSendStatus();
  return (
    <div className="flex min-h-12 items-center justify-between gap-2 rounded-lg bg-primary/10 pl-3">
      <div role="status" className="min-w-0 text-sm leading-tight">
        <p className="flex gap-1"><span className={keepName ? 'shrink-0' : 'truncate'}>{name}:</span><strong className={keepName ? 'truncate' : 'shrink-0'}>{text}</strong></p>
        <p>{status}</p>
      </div>
      {onUndo && (
        <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary underline" onClick={onUndo}>
          <Undo2 className="mr-1 h-4 w-4" />
          {undoLabel}
        </Button>
      )}
      {onFix && (
        <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary underline" onClick={onFix}>
          <Pencil className="mr-1 h-4 w-4" />
          {t('Corrigir')}
        </Button>
      )}
    </div>
  );
}
