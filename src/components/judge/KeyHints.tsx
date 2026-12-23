import { useKeys } from '@/hooks/useKeys';

export interface KeyHint {
  keys: string[];
  label: string;
  /** Sem isto é só o aviso: outra parte da tela cuida da tecla */
  onPress?: (key: string) => void;
}

const ARROWS: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓' };

/** Só no computador: as teclas desta tela, para passar a folha sem o mouse */
export function KeyHints({ hints, isPaused }: { hints: KeyHint[]; isPaused: boolean }) {
  useKeys((pressed, isRepeat) => {
    const key = ARROWS[pressed] ?? pressed.toUpperCase();
    const hint = isPaused || isRepeat ? undefined : hints.find(({ keys, onPress }) => onPress && keys.includes(key));
    hint?.onPress!(key);
    return !!hint;
  });
  return (
    <p className="hidden flex-wrap justify-center gap-x-4 gap-y-1.5 text-sm lg:flex">
      {hints.map(({ keys, label }) => (
        <span key={label} className="whitespace-nowrap">
          {keys.map(key => <kbd key={key} className="mr-1 inline-block min-w-6 rounded border border-gray-400 bg-white px-1.5 text-center font-sans font-semibold">{key}</kbd>)}
          {label}
        </span>
      ))}
    </p>
  );
}
