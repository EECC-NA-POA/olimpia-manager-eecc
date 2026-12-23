import { type MouseEvent, type PointerEvent, type ReactNode, useLayoutEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

/** O segundo toque de um toque duplo cairia na tela seguinte */
export const DOUBLE_TAP_MS = 500;
/** A parte da tela que rola. A folga é para o anel do foco não sair cortado. */
export const SCROLL_AREA = '-mx-1 min-h-0 flex-1 overflow-y-auto p-1';
const FULL_SCREEN = 'max-sm:left-0 max-sm:top-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0';
const SIZES = { md: 'max-w-md', xl: 'max-w-5xl' };

interface LauncherShellProps {
  title: string;
  description: ReactNode;
  /** Um texto para cada tela: quando ele muda, a tela nova só aceita toque que começou nela */
  screen: string;
  /** No lugar do título, como o relógio grande. O título fica só para o leitor de tela. */
  header?: ReactNode;
  /** No computador. `xl` é para passar a folha de papel. */
  size?: keyof typeof SIZES;
  /** Janela de altura fixa no computador: o botão de baixo não muda de lugar de uma tela para outra */
  isTall?: boolean;
  /** Sem isto não há como fechar, nem o X aparece: é o relógio correndo */
  onClose?: () => void;
  children: ReactNode;
}

/** Tela inteira no celular, janela no computador */
export function LauncherShell({ title, description, screen, header, size = 'md', isTall, onClose, children }: LauncherShellProps) {
  const tapGuard = useTapGuard(screen);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose?.(); }}>
      <DialogContent
        className={cn('flex max-h-dvh flex-col gap-2 p-4 focus:outline-none sm:p-6', SIZES[size], FULL_SCREEN, isTall && 'sm:h-[min(46rem,100dvh)]', !onClose && '[&>button:last-child]:hidden')}
        onInteractOutside={event => event.preventDefault()}
        // O foco começa na janela: o Enter do computador não pode apertar o primeiro botão sem querer
        onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
        {...tapGuard}
      >
        <div className={cn(onClose && 'pr-10')}>
          <DialogTitle className={header ? 'sr-only' : 'truncate text-base font-semibold [@media(max-height:600px)]:sr-only'}>{title}</DialogTitle>
          <DialogDescription className={header ? 'sr-only' : 'text-sm text-gray-700'}>{description}</DialogDescription>
          {header}
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const getButton = (target: EventTarget) => (target as Element).closest('button');

/**
 * O dedo que tocou na tela anterior sobe em cima do botão que acabou de nascer ali. Por isso o
 * toque só vale se começou nesta tela, depois de meio segundo, e no mesmo botão. Teclado e leitor
 * de tela passam sempre. O que está em `data-instant` (o CHEGOU) vale desde o primeiro instante.
 */
function useTapGuard(screen: string) {
  const shownAt = useRef(0);
  /** Onde o dedo encostou. Tela nula: foi cedo demais. */
  const press = useRef<{ screen: string | null; button: Element | null }>();
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [screen]);

  return {
    onPointerDownCapture: (event: PointerEvent) => {
      const button = getButton(event.target);
      const isEarly = !button?.closest('[data-instant]') && performance.now() - shownAt.current < DOUBLE_TAP_MS;
      press.current = { screen: isEarly ? null : screen, button };
      if (isEarly) event.stopPropagation();
    },
    onClickCapture: (event: MouseEvent) => {
      const started = press.current;
      press.current = undefined;
      const isTap = started && event.detail > 0;
      if (!isTap || (started.screen === screen && started.button === getButton(event.target))) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
