import { DragRow } from '@/components/venue/DragRow';
import { paint } from '@/components/venue/Piece';
import { toSentence } from '@/lib/planText';
import { getPart, type Pair } from '@/lib/sports';
import type { GamesPlan } from './useGamesPlan';

interface StandingsProps {
  games: GamesPlan;
  group: number;
  /** Em cima da tabela */
  title: string;
  /** Na janela só se lê; na aba, a linha também se toca e se arrasta */
  isReadOnly?: boolean;
  /** Depois de desfazer a escolha de quem passa */
  onUndoChoice?: () => void;
}

/** A tabela de um grupo, na ordem da conta, com o motivo de quem desempatou. Só para a organização. */
export function Standings({ games, group, title, isReadOnly, onUndoChoice }: StandingsProps) {
  const { rules, noun, tournament, toEntrantPiece, listPassers, getLabel, getChoice, undoChoice } = games;
  const { sport: { points, moves }, format: { tempos } } = rules;
  const rows = tournament.tables[group];
  const hasGames = rows.some(({ played }) => played > 0);
  const passers = listPassers(group);
  const choice = undoChoice && getChoice(group);
  const headers = [points[0] === 1 ? 'Vitórias' : 'Pontos', toSentence(noun.many), moves ? 'Golpes' : tempos ? 'Saldo' : toSentence(getPart(rules).many)];
  const describeScored = ([own, other]: Pair) => moves ? own : tempos ? `${own > other ? '+' : ''}${own - other}` : `${own} x ${other}`;
  return (
    <section className={`games-standings ${hasGames ? 'has-position' : ''} ${moves || tempos ? '' : 'has-pairs'}`} aria-label={title}>
      <div className="games-standings-head"><h3>{title}</h3>{headers.map(header => <span key={header}>{header}</span>)}</div>
      {rows.map(({ id, position, points: total, played, scored, reason, isOut }) => {
        const { name, color, drag, onPick, tone, action } = toEntrantPiece(id);
        const isPassing = passers.includes(id);
        const second = toSentence([isPassing && 'passa', isOut && 'não veio', played > 0 && reason && `na frente ${reason}`].filter(Boolean).join(', '));
        const cells = (
          <>
            {hasGames && <i>{position}º</i>}
            <span className="min-w-0"><strong>{name}</strong>{second && <small>{second}</small>}{action && !isReadOnly && <span className="sr-only">, {action}</span>}</span>
            {[total, played, describeScored(scored)].map((value, index) => <b key={index}><span className="sr-only">{headers[index]}: </span>{value}</b>)}
          </>
        );
        const look = { className: `games-standing ${isPassing ? 'is-passing' : ''} ${tone && (!isReadOnly || tone === 'muted') ? `is-${tone}` : ''}`, style: paint(color) };
        return drag && !isReadOnly
          ? <DragRow key={id} seat={drag} onClick={onPick} aria-pressed={tone === 'selected'} {...look}>{cells}</DragRow>
          : <div key={id} {...look}>{cells}</div>;
      })}
      {choice && (
        <button type="button" className="games-redo" onClick={() => { undoChoice(choice); onUndoChoice?.(); }}>
          {getLabel(choice.id)} passa por escolha da organização. <u>Escolher de novo</u>
        </button>
      )}
    </section>
  );
}
