import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Entrant } from '@/hooks/useEntrants';
import type { Game, Outcome, Tournament } from '@/lib/boardGames';
import { abbreviateName } from '@/lib/names';
import type { ChessVenue } from '@/lib/venues';
import { t, tAs } from '@/i18n/t';

/** O que todas as telas do torneio usam */
export interface Desk {
  venue: ChessVenue;
  boards: number;
  tournament: Tournament;
  people: Map<string, Entrant>;
  getName: (id: string) => string;
  /** Mostrou a rodada de agora, ou assumiu: é quem confere e monta a próxima */
  isInCharge: boolean;
}

interface TopProps {
  title: ReactNode;
  side?: ReactNode;
  onBack?: () => void;
}

/** Sempre da mesma altura, e longe do X de fechar */
export const Top = ({ title, side, onBack }: TopProps) => (
  <div className="flex h-12 shrink-0 items-center gap-2 pr-9">
    {onBack && <Button type="button" variant="ghost" size="icon" className="-ml-3 h-11 w-11 shrink-0" onClick={onBack} aria-label={t('Voltar')}><ArrowLeft className="h-5 w-5" /></Button>}
    <h2 className="min-w-0 flex-1 truncate font-display text-[28px] font-bold leading-8 max-[359px]:text-[22px]">{title}</h2>
    {side}
  </div>
);

export const Side = ({ children }: { children: ReactNode }) => <span className="shrink-0 text-right text-sm font-medium leading-4">{children}</span>;
export const RoundCount = ({ number, rounds }: { number: number; rounds: number }) => <Side>{t`Rodada ${number}`}<br />{tAs('total de rodadas')`de ${rounds}`}</Side>;

/** Da altura da última marca, que entra no lugar dela */
export const Hint = ({ children }: { children: ReactNode }) => <p className="flex min-h-12 items-center rounded-lg bg-primary/10 px-3 text-sm">{children}</p>;

/** No computador a janela é larga por causa das mesas com nomes: o que é uma coisa só fica no meio */
export const Column = ({ children }: { children: ReactNode }) => <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-2">{children}</div>;

export const Footer = ({ children }: { children: ReactNode }) => <div className="mt-auto flex gap-2 pt-1.5">{children}</div>;

interface FooterButtonProps {
  children: ReactNode;
  onClick: () => void;
}
export const Main = ({ children, onClick }: FooterButtonProps) => <Button type="button" className="h-14 min-w-0 flex-1 whitespace-normal px-3 text-base font-bold leading-5" onClick={onClick}>{children}</Button>;
export const Extra = ({ children, onClick }: FooterButtonProps) => <Button type="button" variant="outline" className="h-14 shrink-0 border-2 px-3 text-base" onClick={onClick}>{children}</Button>;

/** "Bruno T. ganhou" */
export function describeOutcome({ white, black }: Game, outcome: Outcome | null, getName: Desk['getName']) {
  if (!outcome) return t('resultado apagado');
  const [first, second] = [white, black].map(id => abbreviateName(getName(id)));
  const texts: Record<Outcome, string> = {
    white: t`${first} ganhou`, black: t`${second} ganhou`, draw: tAs('xadrez')`empate`,
    'white-missed': t`${first} não veio`, 'black-missed': t`${second} não veio`, 'both-missed': t('ninguém veio'),
  };
  return texts[outcome];
}

const RESULTS: Record<Outcome, [string, string]> = {
  white: ['1', '0'], black: ['0', '1'], draw: ['½', '½'], 'white-missed': ['0', '1'], 'black-missed': ['1', '0'], 'both-missed': ['0', '0'],
};

/** O resultado na placa de cada um. Quem não ganhou nada fica com a placa clara. */
export function getResultPiece(games: Game[], id: string) {
  const game = games.find(({ white, black }) => white === id || black === id);
  if (!game) return { result: '1' };
  const result = game.outcome && RESULTS[game.outcome][game.white === id ? 0 : 1];
  return result ? { result, ...(result === '0' && { tone: 'muted' as const }) } : {};
}
