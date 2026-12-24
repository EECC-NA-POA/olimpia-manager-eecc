import { isLongName } from '@/components/venue/CourtBoard';
import { DragRow } from '@/components/venue/DragRow';
import { paint } from '@/components/venue/Piece';
import { toSentence } from '@/lib/planText';
import { getPart, type Pair } from '@/lib/sports';
import type { GamesPlan } from './useGamesPlan';
import { bit, rich, t } from '@/i18n/t';

interface StandingsProps {
  games: GamesPlan;
  group: number;
  /** Em cima da tabela */
  title: string;
  /** Na janela só se lê; na aba, a linha também se toca e se arrasta */
  isReadOnly?: boolean;
  /** Ao abrir de novo a pergunta de quem passa */
  onAsk?: () => void;
}

/** A tabela de um grupo, na ordem da conta, com o motivo de quem desempatou. Só para a organização. */
export function Standings({ games, group, title, isReadOnly, onAsk }: StandingsProps) {
  const { rules, noun, tournament, toEntrantPiece, listPassers, getLabel, choices, askTie } = games;
  const { sport: { points, moves }, format: { tempos } } = rules;
  const rows = tournament.tables[group];
  const hasGames = rows.some(({ played }) => played > 0);
  const passers = listPassers(group);
  const headers = [points[0] === 1 ? t('Vitórias') : t('Pontos'), toSentence(noun.many), moves ? t('Golpes') : tempos ? t('Saldo') : toSentence(getPart(rules).many)];
  const describeScored = ([own, other]: Pair) => moves ? own : tempos ? `${own > other ? '+' : ''}${own - other}` : `${own} x ${other}`;
  return (
    <section className={`games-standings ${hasGames ? 'has-position' : ''} ${moves || tempos ? '' : 'has-pairs'} ${noun.many.length > 6 ? 'has-long-noun' : ''}`} aria-label={title}>
      <div className="games-standings-head"><h3>{title}</h3>{headers.map(header => <span key={header}>{header}</span>)}</div>
      {rows.map(({ id, position, points: total, played, scored, reason, isOut }, index) => {
        const { name, color, drag, onPick, tone, action } = toEntrantPiece(id);
        const isPassing = passers.includes(id);
        const second = toSentence([isPassing && t('passa'), isOut && t('não veio'), reason && played > 0 && rows[index + 1].played > 0 && rows[index + 1].position > position && t`na frente ${reason}`].filter(Boolean).join(', '));
        const cells = (
          <>
            {hasGames && <i>{t`${position}º`}</i>}
            <span className="min-w-0"><strong className={isLongName(name) ? 'is-long' : ''}>{name}</strong>{second && <small>{second}</small>}{action && !isReadOnly && <span className="sr-only">, {action}</span>}</span>
            {[total, played, describeScored(scored)].map((value, column) => <b key={column}><span className="sr-only">{headers[column]}: </span>{value}</b>)}
          </>
        );
        const look = { className: `games-standing ${isPassing ? 'is-passing' : ''} ${tone && (!isReadOnly || tone === 'muted') ? `is-${tone}` : ''}`, style: paint(color) };
        return drag && !isReadOnly
          ? <DragRow key={id} seat={drag} onClick={onPick} aria-pressed={tone === 'selected'} {...look}>{cells}</DragRow>
          : <div key={id} {...look}>{cells}</div>;
      })}
      {choices[group].map(({ slot }) => (
        <button key={slot} type="button" className="games-redo" onClick={() => { askTie(slot); onAsk?.(); }}>
          {rich`${getLabel(slot)} passa por escolha da organização. ${<u>{bit`Escolher de novo`}</u>}`}
        </button>
      ))}
    </section>
  );
}
