import { PlanTab, PlanTabs } from '@/components/plan/PlanTabs';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Entrant } from '@/hooks/useEntrants';
import { getTurn, type Round } from '@/lib/boardGames';
import { listNamePages } from '@/lib/chessTables';
import { shortenName } from '@/lib/names';
import type { ChessVenue } from '@/lib/venues';
import { ChessHall, type ChessTable } from './ChessHall';
import type { PieceData } from './Piece';
import { t, tSaved } from '@/i18n/t';

/** Três fileiras de mesas com nomes, junto com o título e o botão: duas mesas por fileira no celular e cinco no computador */
export const useNamesPerPage = () => useIsMobile() ? 6 : 15;

/** Uma cadeira pode estar vazia enquanto a rodada 1 é montada */
export interface NamedTable {
  board: number;
  white?: string;
  black?: string;
}

interface ChessRoundProps {
  venue: ChessVenue;
  boards: number;
  people: Map<string, Entrant>;
  tables: NamedTable[];
  free?: Round['free'];
  page: number;
  onPage: (page: number) => void;
  /** O que muda na placa: o resultado, o toque. Sem mesa, a pessoa folga. */
  getPiece?: (id: string, board: number | null) => Partial<PieceData>;
  getEmptyDetail?: (opponent: string) => string | undefined;
  getAlert?: (table: NamedTable) => string | undefined;
  isChecked?: (page: number) => boolean;
}

/** Quem enfrenta quem em uma rodada, um pouco de mesas por aba */
export function ChessRound({ venue, boards, people, tables, free = [], page, onPage, getPiece, getEmptyDetail, getAlert, isChecked }: ChessRoundProps) {
  const pages = listNamePages(tables, free, boards, useNamesPerPage());
  const open = Math.min(page, pages.length - 1);
  const toPiece = (id: string | undefined, opponent: string | undefined, board: number | null): PieceData => {
    if (!id) return { detail: opponent && getEmptyDetail?.(opponent) };
    const piece = getPiece?.(id, board);
    // Com o resultado ao lado, cabe menos do nome
    return { name: shortenName(people.get(id)?.name ?? t('Nome não carregado'), piece?.result ? 14 : 16), isWoman: people.get(id)?.isWoman, ...piece };
  };
  return (
    <div>
      {pages.length > 1 && (
        <PlanTabs surface="hall" label={t('Mesas')}>
          {pages.map(({ label }, index) => (
            <PlanTab key={label} id={String(index)} label={label} isShown={index === open} isFull={isChecked?.(index) ?? false} onClick={() => onPage(index)} />
          ))}
        </PlanTabs>
      )}
      <ChessHall
        venue={venue}
        tables={(pages[open]?.tables ?? []).map((table): ChessTable => ({
          number: getTurn(table.board, boards).table,
          black: toPiece(table.black, table.white, table.board),
          white: toPiece(table.white, table.black, table.board),
          alert: getAlert?.(table),
        }))}
        free={open === pages.length - 1 ? free.map(({ id, situation }) => ({ id, label: tSaved(situation), ...toPiece(id, undefined, null) })) : []}
      />
    </div>
  );
}
