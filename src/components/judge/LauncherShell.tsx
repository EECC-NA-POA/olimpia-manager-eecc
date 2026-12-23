import { createContext, type MouseEvent, type MutableRefObject, type PointerEvent, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { isSecondTap } from '@/hooks/useSingleTap';
import { cn } from '@/lib/utils';

/** A parte da tela que rola. A folga é para o anel do foco não sair cortado. */
export const SCROLL_AREA = '-mx-1 min-h-0 flex-1 overflow-y-auto p-1';
const FULL_SCREEN = 'max-sm:left-0 max-sm:top-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0';
const SIZES = { md: 'max-w-md', xl: 'max-w-5xl' };

interface LauncherWindowProps {
  /** No computador. `xl` é para passar a folha de papel. */
  size?: keyof typeof SIZES;
  /** Janela de altura fixa no computador: o botão de baixo não muda de lugar de uma tela para outra */
  isTall?: boolean;
  /** Sem isto não há como fechar, nem o X aparece: é o relógio correndo */
  onClose?: () => void;
  children: ReactNode;
}

interface LauncherScreenProps {
  title: string;
  description: ReactNode;
  /** Um texto para cada tela: quando ele muda, a tela nova só aceita toque que começou nela */
  screen: string;
  /** No lugar do título, como o relógio grande. O título fica só para o leitor de tela. */
  header?: ReactNode;
  children: ReactNode;
}

interface Shown { screen: string; at: number }
const WindowContext = createContext<{ shown: MutableRefObject<Shown>; hasClose: boolean; isLeaving: boolean; setUnsaved: (text: string) => void } | null>(null);

/** Uma tela que se basta */
export const LauncherShell = ({ size, isTall, onClose, ...screen }: LauncherWindowProps & LauncherScreenProps) => (
  <LauncherWindow size={size} isTall={isTall} onClose={onClose}><LauncherScreen {...screen} /></LauncherWindow>
);

/** Tela inteira no celular, janela no computador. Uma só para várias `LauncherScreen`: trocar de tela não pisca nem perde o foco. */
export function LauncherWindow({ size = 'md', isTall, onClose, children }: LauncherWindowProps) {
  const shown = useRef<Shown>({ screen: '', at: 0 });
  const tapGuard = useTapGuard(shown);
  const [unsaved, setUnsaved] = useState('');
  const [isLeaving, setIsLeaving] = useState(false);
  return (
    // Com o relógio correndo a janela segura o voltar do celular: um toque sem querer não tira o juiz da chegada
    <Dialog open inHistory={!!onClose && !unsaved} onOpenChange={open => { if (!open) unsaved ? setIsLeaving(true) : onClose?.(); }}>
      <DialogContent
        className={cn('flex max-h-dvh flex-col gap-2 p-4 focus:outline-none sm:p-6', SIZES[size], FULL_SCREEN, isTall && 'sm:h-[min(46rem,100dvh)]', !onClose && '[&>button:last-child]:hidden')}
        onInteractOutside={event => event.preventDefault()}
        // O foco começa na janela: o Enter do computador não pode apertar o primeiro botão sem querer
        onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
        {...tapGuard}
      >
        <WindowContext.Provider value={{ shown, hasClose: !!onClose, isLeaving, setUnsaved }}>{children}</WindowContext.Provider>
        {isLeaving && (
          <ConfirmDialog
            title={`Sair sem salvar ${unsaved}?`}
            description="O que você digitou ainda não foi guardado."
            confirmLabel="Sair sem salvar"
            destructive
            onConfirm={() => { setIsLeaving(false); onClose?.(); }}
            onClose={() => setIsLeaving(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function LauncherScreen({ title, description, screen, header, children }: LauncherScreenProps) {
  const { shown, hasClose } = useContext(WindowContext)!;
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    shown.current = { screen, at: performance.now() };
    // Em celular baixo a janela rola, e a tela nova começa do alto
    top.current!.parentElement!.scrollTop = 0;
  }, [shown, screen]);
  return (
    <>
      <div ref={top} className={cn(hasClose && 'pr-10')}>
        <DialogTitle className={header ? 'sr-only' : 'truncate text-base font-semibold [@media(max-height:600px)]:sr-only'}>{title}</DialogTitle>
        <DialogDescription className={header ? 'sr-only' : 'text-sm text-gray-700'}>{description}</DialogDescription>
        {header}
      </div>
      {children}
    </>
  );
}

/** O que foi digitado e ainda não foi salvo: fechar a janela, ou voltar pelo celular, pergunta antes. Devolve se a pergunta está na tela. */
export function useUnsaved(text: string) {
  const { isLeaving, setUnsaved } = useContext(WindowContext)!;
  useEffect(() => { setUnsaved(text); return () => setUnsaved(''); }, [setUnsaved, text]);
  return isLeaving;
}

const getButton = (target: EventTarget) => (target as Element).closest('button');

/**
 * O dedo que tocou na tela anterior sobe em cima do botão que acabou de nascer ali. Por isso o
 * toque só vale se começou nesta tela e no mesmo botão, e se não é o segundo de um toque duplo.
 * Teclado e leitor de tela passam sempre. O que está em `data-instant` (o CHEGOU) vale desde o primeiro instante.
 */
function useTapGuard(shown: MutableRefObject<Shown>) {
  /** Onde o dedo encostou. Tela nula: não vale. */
  const press = useRef<{ screen: string | null; button: Element | null }>();

  return {
    onPointerDownCapture: (event: PointerEvent) => {
      const { screen, at } = shown.current;
      const button = getButton(event.target);
      const isSecond = !button?.closest('[data-instant]') && isSecondTap(event, at);
      press.current = { screen: isSecond ? null : screen, button };
      if (isSecond) event.stopPropagation();
    },
    onClickCapture: (event: MouseEvent) => {
      const started = press.current;
      press.current = undefined;
      const isTap = started && event.detail > 0;
      if (!isTap || (started.screen === shown.current.screen && started.button === getButton(event.target))) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
