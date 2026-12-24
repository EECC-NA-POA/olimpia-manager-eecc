import '@/styles/board.css';
import '@/styles/boards/start.css';
import { DragRow } from './DragRow';
import { Figure, paint, type PieceData } from './Piece';
import { t } from '@/i18n/t';

export interface BibPiece extends PieceData {
  number?: string;
  /** Qual das provas que largam juntas, de 0 em diante: muda a faixa do papel */
  race?: number;
}

/** Sem número: "Bruno Lima" é "BL", e "Equipe Sul" é "Sul" */
export const getInitials = (name: string) => {
  const words = name.trim().replace(/^equipe\s+/i, '').split(/\s+/);
  return words.length === 1 ? words[0].slice(0, 3) : `${words[0][0]}${words.at(-1)![0]}`.toUpperCase();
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
        {name ? number ?? getInitials(name) : action ?? t('Livre')}
      </span>
      {name && <span className="sr-only">{[number, name, result].filter(Boolean).join(', ')}{typeof detail === 'string' && `, ${detail}`}</span>}
    </Row>
  );
}
