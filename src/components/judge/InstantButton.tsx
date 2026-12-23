import type { ButtonHTMLAttributes, SyntheticEvent } from 'react';
import { type Instant, readTouch } from '@/lib/race';
import { cn } from '@/lib/utils';

interface InstantButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onTouch: (at: Instant) => void;
}

/** LARGOU e CHEGOU: contam no encostar do dedo, com a hora do próprio toque, e cada dedo conta */
export function InstantButton({ onTouch, className, ...props }: InstantButtonProps) {
  const touch = ({ timeStamp }: SyntheticEvent) => onTouch(readTouch(timeStamp, performance.now(), Date.now()));
  return (
    <button
      type="button"
      onPointerDown={event => {
        if (event.button !== 0) return;
        touch(event);
        // O resto do clique tiraria o foco do CHEGOU, que nasce quando o mouse aperta LARGOU
        if (event.pointerType === 'mouse') event.preventDefault();
      }}
      // O teclado e o leitor de tela só mandam o clique, sem dedo
      onClick={event => { if (event.detail === 0) touch(event); }}
      // O Enter segurado repete o clique, e cada um contaria mais uma chegada
      onKeyDown={event => { if (event.repeat) event.preventDefault(); }}
      onContextMenu={event => event.preventDefault()}
      className={cn(
        'w-full touch-none select-none rounded-xl font-display font-bold uppercase leading-none tracking-wide [-webkit-touch-callout:none]',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-foreground focus-visible:ring-offset-2',
        className,
      )}
      {...props}
    />
  );
}
