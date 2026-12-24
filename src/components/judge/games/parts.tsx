import type { ReactNode } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import '@/styles/boards/game.css';
import { LauncherScreen } from '../LauncherShell';
import { rich, t } from '@/i18n/t';

interface ScreenProps {
  /** Muda a cada tela: o toque que sobrou da anterior não vale na nova */
  id: string;
  /** "Quadra 1, jogo 3" */
  title: string;
  /** O que a tela pergunta ou diz, em letra grande */
  question: string;
  onBack?: () => void;
  children: ReactNode;
}

/** Duas linhas, duas linhas menores e três linhas */
const SMALLER = ['is-long', 'is-longer', 'is-longest'];
/** Nome comprido não cabe em uma linha com a letra grande: encolhe até caber, sem mudar a altura do alto. Mede de novo quando o celular gira. */
const fitQuestion = (text: HTMLParagraphElement | null) => {
  if (!text) return;
  const fit = () => {
    text.classList.remove(...SMALLER);
    for (const size of SMALLER) if (text.scrollHeight > text.clientHeight) text.classList.add(size);
  };
  fit();
  new ResizeObserver(fit).observe(text);
};

/** "2 x 0" não se parte entre as linhas */
const keepScore = (text: string) => text.replace(/(\d) x (\d)/g, '$1\u00A0x\u00A0$2');

/** Uma tela do jogo. O alto tem sempre a mesma altura, longe do X de fechar. */
export const Screen = ({ id, title, question, onBack, children }: ScreenProps) => (
  <LauncherScreen
    title={title}
    description={question}
    screen={id}
    header={
      <div className="-my-1 flex h-[calc(44px+1.25rem)] items-center gap-1">
        {onBack && <Button type="button" variant="ghost" size="icon" className="-ml-3 h-12 w-11 shrink-0" onClick={onBack} aria-label={t('Voltar')}><ArrowLeft className="h-5 w-5" /></Button>}
        <div className="min-w-0 flex-1 self-start">
          <p className="truncate text-sm font-medium leading-5 max-[359px]:text-[13px]">{title}</p>
          <div aria-live="polite"><p key={question} ref={fitQuestion} className="game-question">{keepScore(question)}</p></div>
        </div>
      </div>
    }
  >
    {children}
  </LauncherScreen>
);

/** Os botões ficam sempre embaixo, perto do dedo, e no mesmo lugar de uma tela para outra */
export const Footer = ({ children }: { children: ReactNode }) => <div className="mt-auto grid shrink-0 gap-2 pt-1">{children}</div>;

interface ActionProps {
  children: ReactNode;
  onClick: () => void;
  isDisabled?: boolean;
  className?: string;
}

// Alturas em px: com a letra do aparelho maior, o botão só cresce se o texto passar de linha, e a tela não rola
/** O que quase sempre vem a seguir: um por tela */
export const Main = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" className={cn('h-auto min-h-[64px] [@media(max-height:600px)]:min-h-[56px] whitespace-normal px-3 py-1 text-[min(1.125rem,5.7vw)] font-bold leading-6 [text-wrap:balance] [&_svg]:size-6', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
);
export const Second = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" variant="outline" className={cn('h-auto min-h-[56px] whitespace-normal border-2 px-3 py-1 text-base font-semibold leading-5 [text-wrap:balance]', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
);
export const Third = ({ children, onClick, isDisabled, className }: ActionProps) => (
  <Button type="button" variant="ghost" className={cn('h-auto min-h-[48px] [@media(max-height:600px)]:min-h-[44px] whitespace-normal px-2 py-1 text-base font-semibold leading-5 underline decoration-1 underline-offset-4 [text-wrap:balance]', className)} disabled={isDisabled} onClick={onClick}>{children}</Button>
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
  <div role="status" className={cn('game-small flex h-[48px] shrink-0 items-center justify-between gap-2 rounded-lg px-3 leading-tight', isWarning ? 'bg-amber-100 text-amber-950' : 'bg-primary/10')}>
    <p className="line-clamp-2 min-w-0">{children}</p>
    {action && <Button type="button" variant="ghost" className="-mr-3 h-12 shrink-0 px-3 text-base font-semibold underline underline-offset-4 hover:bg-transparent" onClick={onAction}>{action}</Button>}
  </div>
);

export const UndoButton = ({ label, onClick }: { label: string | null; onClick: () => void }) => (
  <Button type="button" variant="outline" className="h-auto min-h-[56px] min-w-0 gap-3 border-2 px-3 py-0 text-base font-semibold [&_svg]:size-6" disabled={!label} onClick={onClick}>
    <Undo2 />
    {label ? <span className="min-w-0 text-left leading-5">{rich`Desfazer${<span className="game-small line-clamp-2 whitespace-normal font-medium leading-4">{label}</span>}`}</span> : t('Nada para desfazer')}
  </Button>
);
