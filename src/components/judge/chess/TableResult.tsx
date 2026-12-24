import { type ReactNode, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChessBoard, type Winner } from '@/components/venue/ChessBoard';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import type { Game, Outcome } from '@/lib/boardGames';
import { shortenName } from '@/lib/names';
import { cn } from '@/lib/utils';
import { Column, type Desk, Extra, Footer, Hint, Top } from './parts';
import { t } from '@/i18n/t';

/** O tempo de ver quem ficou marcado, antes de sair da mesa */
const SHOW_MS = 600;
const NAME_LIMIT = 22;

const WINNERS: Record<Outcome, Winner | undefined> = {
  white: 'white', black: 'black', draw: 'draw', 'white-missed': 'black', 'black-missed': 'white', 'both-missed': undefined,
};

/** No computador, sem o mouse: a letra aparece no tabuleiro */
const KEYS: Record<string, Outcome> = { p: 'black', e: 'draw', b: 'white' };

interface TableResultProps {
  desk: Desk;
  /** "Mesa 7" ou "Turno 2, mesa 7" */
  name: string;
  game: Game;
  /** O resultado é só deste juiz: o de outro ele corrige, não apaga */
  canErase: boolean;
  /** A última marca, com o desfazer */
  notice: ReactNode;
  onTakeOver: () => void;
  onBack: () => void;
  onPick: (outcome: Outcome | null) => void;
  /** Depois de mostrar o que ficou marcado */
  onDone: () => void;
  /** Passando do papel: a próxima mesa, sem marcar esta */
  onSkip?: () => void;
}

/** 3. Quem ganhou: um toque no tabuleiro */
export function TableResult({ desk: { venue, getName, isInCharge }, name, game, canErase, notice, onTakeOver, onBack, onPick, onDone, onSkip }: TableResultProps) {
  const [isAsking, setIsAsking] = useState(false);
  const hasPicked = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timerRef.current), []);
  usePauseRefresh();
  const { outcome, hasConflict } = game;
  const isLocked = game.isConfirmed && !isInCharge;
  const [white, black] = [game.white, game.black].map(id => shortenName(getName(id), NAME_LIMIT));

  const pick = (picked: Outcome | null, isTyped = false) => {
    if (isLocked || hasPicked.current) return;
    hasPicked.current = true;
    setIsAsking(false);
    onPick(picked);
    // Quem digita o papel sem olhar a tela não pode perder uma letra enquanto a próxima mesa abre
    if (isTyped && onSkip) flushSync(onDone);
    else timerRef.current = setTimeout(onDone, SHOW_MS);
  };
  useEffect(() => {
    const onKey = ({ key, repeat, ctrlKey, metaKey, altKey }: KeyboardEvent) => {
      const typed = KEYS[key.toLowerCase()];
      if (typed && !isAsking && !repeat && !ctrlKey && !metaKey && !altKey) pick(typed, true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Column>
      <Top
        title={t('Quem ganhou?')}
        onBack={onBack}
        side={(
          <span className={cn('shrink-0 rounded-lg bg-olimpics-green-deep px-2.5 pb-1 pt-0.5 font-display text-2xl font-bold leading-8 text-white', name.includes(', ') && 'text-xl leading-5')}>
            {/* "Turno 2" em cima de "Mesa 3": lado a lado cortaria a pergunta */}
            {name.split(', ').map(part => <span key={part} className="block first-letter:uppercase">{part}</span>)}
          </span>
        )}
      />
      {hasConflict
        ? <p role="alert" className="flex min-h-12 items-center rounded-lg bg-red-700 px-3 text-sm font-semibold text-white">{t('Dois juízes marcaram diferente. Pergunte à mesa e toque em quem ganhou.')}</p>
        : isLocked ? <Hint>{t('Já foi conferido por quem mostrou a rodada.')}</Hint>
        : notice ?? <Hint>{outcome === 'both-missed' ? t('Ninguém veio. Mudou? Toque em quem ganhou.') : t('Toque no lado de quem ganhou.')}</Hint>}
      <ChessBoard venue={venue} black={black} white={white} winner={outcome ? WINNERS[outcome] : undefined} onPick={pick} />
      <Footer>
        {isLocked ? <Extra onClick={onTakeOver}>{t('Assumir a rodada')}</Extra> : (
          <>
            <Button type="button" variant="ghost" className="h-14 flex-1 px-2 text-base underline" onClick={() => setIsAsking(true)}>{t('Alguém não veio')}</Button>
            {canErase && <Button type="button" variant="ghost" className="h-14 flex-1 px-2 text-base underline" onClick={() => pick(null)}>{t('Apagar resultado')}</Button>}
            {onSkip && !outcome && <Button type="button" variant="ghost" className="h-14 flex-1 px-2 text-base underline" onClick={onSkip}>{t('Pular')}</Button>}
          </>
        )}
      </Footer>
      {isAsking && (
        <Dialog open onOpenChange={setIsAsking}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('Quem não veio?')}</DialogTitle>
              <DialogDescription>{t('Quem está na mesa ganha 1 ponto.')}</DialogDescription>
            </DialogHeader>
            <ChoiceList<Outcome>
              label={t('Quem não veio')}
              value={outcome}
              choices={[
                { value: 'black-missed', label: black, hint: t('Joga de pretas') },
                { value: 'white-missed', label: white, hint: t('Joga de brancas') },
                { value: 'both-missed', label: t('Ninguém veio'), hint: t('Os dois ficam sem ponto') },
              ]}
              onPick={pick}
            />
          </DialogContent>
        </Dialog>
      )}
    </Column>
  );
}
