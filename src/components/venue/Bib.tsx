import { getFirstName } from '@/lib/names';
import '@/styles/board.css';
import '@/styles/boards/start.css';
import { DragRow } from './DragRow';
import { Figure, paint, type PieceData } from './Piece';

export interface BibPiece extends PieceData {
  number?: string;
  /** Qual das provas que largam juntas, de 0 em diante: muda a faixa do papel */
  race?: number;
}

/** Sem número, as iniciais: "Bruno Lima" é "BL" */
const getInitials = (name: string) => {
  const last = name.trim().split(/\s+/).at(-1)!;
  return `${getFirstName(name)[0]}${last === getFirstName(name) ? '' : last[0]}`.toUpperCase();
};

/** Uma pessoa com o número no peito. Sem nome, é o lugar de mais um. */
export function Bib({ number, race = 0, name, detail, result, tone, action, color, isWoman, onPick, drag }: BibPiece) {
  const Row = drag ? DragRow : onPick ? 'button' : 'span';
  return (
    <Row
      {...(onPick && { type: 'button' as const, onClick: onPick, 'aria-pressed': tone === 'selected' })}
      {...(drag && { seat: drag })}
      className={`bib ${name ? '' : 'is-empty'} ${tone ? `is-${tone}` : ''} ${result ? 'is-done' : ''}`}
      style={paint(color)}
    >
      {name && tone !== 'muted' && <Figure pose="stand" isWoman={isWoman} />}
      <span className={`bib-paper is-race-${Math.min(race, 3)} ${name && !number ? 'is-unnumbered' : ''}`} aria-hidden={!!name}>
        {name ? number ?? getInitials(name) : action ?? 'Livre'}
      </span>
      {name && <span className="sr-only">{[number, name, result].filter(Boolean).join(', ')}{typeof detail === 'string' && `, ${detail}`}</span>}
    </Row>
  );
}
