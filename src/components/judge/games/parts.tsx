import type { ReactNode } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LauncherShell } from '../LauncherShell';

interface ScreenProps {
  /** Muda a cada tela: o toque que sobrou da anterior não vale na nova */
  id: string;
  /** "Quadra 1, jogo 3" */
  title: string;
  /** O que a tela pergunta ou diz, em letra grande */
  question: string;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** O que cabe em uma linha com a letra grande. Nome comprido passa para duas, sem mudar a altura do alto. */
const ONE_LINE = 23;

/** Uma tela do jogo. O alto tem sempre a mesma altura, longe do X de fechar. */
export const Screen = ({ id, title, question, onBack, onClose, children }: ScreenProps) => (
  <LauncherShell
    title={title}
    description={question}
    screen={id}
    onClose={onClose}
    header={
      <div className="-my-1 flex h-16 items-center gap-1">
        {onBack && <Button type="button" variant="ghost" size="icon" className="-ml-3 h-12 w-11 shrink-0" onClick={onBack} aria-label="Voltar"><ArrowLeft className="h-5 w-5" /></Button>}
        <div className="min-w-0 flex-1 self-start">
          <p className="truncate text-sm font-medium leading-5">{title}</p>
          <p className={cn('line-clamp-2 font-display font-bold [text-wrap:balance]', question.length > ONE_LINE ? 'text-[22px] leading-[22px]' : 'text-[28px] leading-9 max-[359px]:text-2xl max-[359px]:leading-9')} aria-live="polite">{question}</p>
        </div>
      </div>
    }
  >
    {children}
  </LauncherShell>
);

/** Os botões ficam sempre embaixo, perto do dedo, e no mesmo lugar de uma tela para outra */
export const Footer = ({ children }: { children: ReactNode }) => <div className="mt-auto grid shrink-0 gap-2 pt-1">{children}</div>;

interface ActionProps {
  children: ReactNode;
  onClick: () => void;
  isDisabled?: boolean;
  className?: string;
}

/** O que quase sempre vem a seguir: um por tela */
export const Main = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" className={cn('h-16 whitespace-normal px-3 text-lg font-bold leading-6 [text-wrap:balance]', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
);
export const Second = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" variant="outline" className={cn('h-14 whitespace-normal border-2 px-3 text-base font-semibold leading-5 [text-wrap:balance]', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
);
export const Third = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" variant="ghost" className={cn('h-12 whitespace-normal px-2 text-base font-semibold leading-5 underline decoration-1 underline-offset-4', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
);

interface StripProps {
  children: ReactNode;
  isWarning?: boolean;
  /** "Conferir", "Rever" */
  action?: string;
  onAction?: () => void;
}

/** A faixa do alto, sempre da mesma altura: a dica, o último resultado ou o que falta conferir */
export const Strip = ({ children, isWarning, action, onAction }: StripProps) => (
  <div role="status" className={cn('flex h-12 shrink-0 items-center justify-between gap-2 rounded-lg px-3 text-sm leading-[18px]', isWarning ? 'bg-amber-100 text-amber-950' : 'bg-primary/10')}>
    <p className="line-clamp-2 min-w-0">{children}</p>
    {action && <Button type="button" variant="ghost" className="-mr-3 h-12 shrink-0 px-3 text-base font-semibold underline underline-offset-4 hover:bg-transparent" onClick={onAction}>{action}</Button>}
  </div>
);

export const UndoButton = ({ label, onClick }: { label: string | null; onClick: () => void }) => (
  <Button type="button" variant="outline" className="h-14 min-w-0 border-2 px-3 text-base font-semibold" disabled={!label} onClick={onClick}>
    <Undo2 className="h-5 w-5" />
    <span className="truncate">{label ? `Desfazer: ${label}` : 'Nada para desfazer'}</span>
  </Button>
);
