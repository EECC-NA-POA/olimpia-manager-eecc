import { type ComponentType, useState } from 'react';
import { ChessHall, ChessPreview, type ChessTable } from '@/components/venue/ChessHall';
import { ChessRound } from '@/components/venue/ChessRound';
import { type Color, describeTables, fillSeats, getBoard, getColor, readTournament } from '@/lib/boardGames';
import { getChessSettings } from '@/lib/chessTables';
import { listLanes, type Runner } from '@/lib/heats';
import { CHESS_TEXT } from '@/lib/planText';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { ChessVenue } from '@/lib/venues';
import type { BoardProps, PlanBoard, PlannerProps, SeatPiece } from './board';
import { BoardPlanner } from './BoardPlanner';
import { ChessSheets } from './ChessSheets';
import { PlanHeader } from './PlanHeader';
import { bit, t } from '@/i18n/t';

const MAX_BOARDS = 40;
/** Seis mesas por aba: cabem na tela do celular com o título e o botão */
const PAGE_SIZE = 12;

/** Duas cadeiras em cada mesa */
function toTables(seats: SeatPiece[]): ChessTable[] {
  const find = (table: number, color: Color) => seats.find(({ lane }) => getBoard(lane!) === table && getColor(lane!) === color)!;
  return [...new Set(seats.map(({ lane }) => getBoard(lane!)))].map(number => {
    const [black, white] = [find(number, 'black'), find(number, 'white')];
    return { number, black, white, isWide: [black, white].some(({ name, detail }) => !name && !!detail) };
  });
}

// Fora da tela: criados de novo a cada toque, o salão piscaria inteiro
const createBoard = (venue: ChessVenue): ComponentType<BoardProps> => ({ seats, label, children }) =>
  <ChessHall venue={venue} label={label} tables={toTables(seats)}>{children}</ChessHall>;
const BOARDS: Record<ChessVenue, ComponentType<BoardProps>> = { chess: createBoard('chess'), checkers: createBoard('checkers') };
const Preview = ({ size }: { size: number }) => <ChessPreview boards={size / 2} />;

const isSameTable = (a: Pick<Runner, 'heat' | 'lane'>, b: Pick<Runner, 'heat' | 'lane'>) =>
  a.lane !== null && b.lane !== null && a.heat === b.heat && getBoard(a.lane) === getBoard(b.lane);

/** Quem sobra no número ímpar. Com mais de um sozinho, o juiz ainda junta os dois. */
const getFreeDetail: PlanBoard['getFreeDetail'] = (seat, runners, getCall) => {
  const [alone, ...others] = runners.filter(runner => !runners.some(other => other !== runner && isSameTable(other, runner)));
  return alone && others.length === 0 && isSameTable(alone, seat) ? t`Se ficar assim, ${getCall(alone.id)} folga e ganha 1 ponto.` : undefined;
};

/** Xadrez e dama: a organização monta só a rodada 1. As outras saem do celular do juiz. */
export function ChessPlanner(props: PlannerProps) {
  const { modality, fields, entrants, scores } = props;
  const venue: ChessVenue = getModalityVenue(modality, fields) === 'checkers' ? 'checkers' : 'chess';
  if (readTournament(scores).rounds.length > 0) return <CurrentRound {...props} venue={venue} />;
  /** Com todo mundo sentado, dois a dois */
  const seatCount = 2 * Math.ceil(entrants.length / 2);

  const board: PlanBoard = {
    text: CHESS_TEXT,
    words: {
      help: t('Toque em uma pessoa e depois na cadeira.'), waiting: t('Sem mesa'), complete: t('Todo mundo tem mesa'), without: t('sem mesa'),
      takeOut: t('Tirar da mesa'), draw: t('Sortear as mesas'),
    },
    surface: 'hall',
    pose: 'stand',
    size: {
      initial: Math.min(MAX_BOARDS, getChessSettings(fields).boards) * 2,
      question: {
        title: t('Quantos tabuleiros dá para usar?'), unit: t('tabuleiros'), hint: t('Duas pessoas em cada um. Vale só para esta prova.'),
        min: 2, max: MAX_BOARDS * 2, step: 2, format: size => String(size / 2),
      },
    },
    // Mesa que ninguém vai usar não aparece, nem no último turno
    getLanes: (size, turn = 1) => listLanes(Math.max(2, Math.min(size, seatCount - (turn - 1) * size))),
    // Mudar uma cadeira muda o jogo de quem está na outra
    getSpot: ({ heat, lane }) => `${heat}:${getBoard(lane ?? 0)}`,
    getStartText: (count, size) => {
      const turns = Math.ceil(Math.floor(count / 2) / (size / 2));
      return turns > 1 ? t`Com ${size / 2} ${size === 2 ? bit`tabuleiro` : bit`tabuleiros`}, cada rodada sai em ${turns} turnos.` : t('Todo mundo joga ao mesmo tempo.');
    },
    Board: BOARDS[venue],
    Preview,
    Sheets: ChessSheets,
    pageSize: PAGE_SIZE,
    getPageLabel: (turn, seats, turnCount) => describeTables(turn, [...new Set(seats.map(getBoard))], turnCount > 1),
    getFreeDetail,
    fill: options => fillSeats({ ...options, everyone: entrants }),
  };
  return <BoardPlanner {...props} board={board} />;
}

/** Depois que o juiz mostrou a rodada 1, só para ver */
function CurrentRound({ modality, fields, entrants, scores, onBack, venue }: PlannerProps & { venue: ChessVenue }) {
  const [page, setPage] = useState(0);
  const { rounds } = readTournament(scores);
  const { games, free } = rounds.at(-1)!;
  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PlanHeader modality={modality} onBack={onBack} />
      <p className="rounded-lg bg-muted p-4">
        <strong className="block font-display text-2xl">{t`Rodada ${rounds.length}`}</strong>
        {t('A disputa já começou. Daqui para a frente, quem monta é o juiz.')}
      </p>
      <ChessRound venue={venue} boards={getChessSettings(fields).boards} people={new Map(entrants.map(entrant => [entrant.id, entrant]))} tables={games} free={free} page={page} onPage={setPage} />
    </div>
  );
}
