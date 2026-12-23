import { type ReactNode, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PlanTab, PlanTabs } from '@/components/plan/PlanTabs';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChessTables, type TableMark } from '@/components/venue/ChessHall';
import { ChessRound } from '@/components/venue/ChessRound';
import { type Game, getTurn, isRoundConfirmed, isRoundDone, type Tournament } from '@/lib/boardGames';
import { listNamePages, paginate, type TablePage } from '@/lib/chessTables';
import { matchesSearch } from '@/lib/text';
import { QueueNotice } from '../QueueNotice';
import { type Desk, Extra, Footer, getResultPiece, Main, RoundCount, Top } from './parts';

const NUMBERS_PER_PAGE = 20;

/** Como o salão estava quando o juiz abriu a última mesa: ele volta para o mesmo lugar */
export interface HallView {
  board: number | null;
  hasNames: boolean;
}

interface PlayingProps {
  desk: Desk;
  number: number;
  rounds: number;
  /** A última marca ou, sem ela, o que fazer */
  notice: ReactNode;
  hall: HallView;
  onOpen: (board: number, hasNames: boolean) => void;
  onChooseRound: (round: number) => void;
  onCheck: () => void;
  onTakeOver: () => void;
  onReopen: () => void;
  /** Só olhando, ou corrigindo uma rodada que já passou */
  onLeave?: () => void;
}

const isPlaying = ({ outcome }: Game) => outcome === null;
const getMark = ({ outcome, hasConflict }: Game): TableMark['mark'] =>
  hasConflict ? 'conflict' : !outcome ? undefined : outcome === 'white' || outcome === 'black' || outcome === 'draw' ? outcome : 'missed';

/** A aba em que o juiz estava ou, se ela já acabou, a primeira que ainda joga */
function findPage(pages: TablePage<Game>[], board: number | null) {
  const own = pages.findIndex(({ tables }) => tables.some(game => game.board === board) && tables.some(isPlaying));
  return Math.max(0, own >= 0 ? own : pages.findIndex(({ tables }) => tables.some(isPlaying)));
}

/** 2. O salão, com a rodada andando ou uma que já passou */
export function Playing({ desk, number, rounds, notice, hall, onOpen, onChooseRound, onCheck, onTakeOver, onReopen, onLeave }: PlayingProps) {
  const { tournament, boards, venue, isInCharge, getName, people } = desk;
  const round = tournament.rounds[number - 1];
  const numberPages = paginate(round.games, boards, NUMBERS_PER_PAGE);
  const [hasNames, setHasNames] = useState(hall.hasNames);
  const [page, setPage] = useState(() => findPage(hall.hasNames ? listNamePages(round.games, round.free, boards) : numberPages, hall.board));
  const [search, setSearch] = useState('');
  const [isChoosing, setIsChoosing] = useState(false);
  const missing = round.games.filter(isPlaying).length;
  const isUntouched = !onLeave && round.games.every(({ outcome, hasConflict }) => outcome === null && !hasConflict);

  if (hasNames) {
    const found = round.games.filter(({ white, black }) => [white, black].some(id => matchesSearch(getName(id), search)));
    return (
      <>
        <div className="flex h-12 shrink-0 items-center gap-1 pr-9">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-3 h-11 w-11 shrink-0"
            onClick={() => { setHasNames(false); setSearch(''); setPage(findPage(numberPages, hall.board)); }}
            aria-label="Voltar"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1"><SearchInput label="Achar pelo nome" value={search} onChange={value => { setSearch(value); setPage(0); }} /></div>
        </div>
        {found.length === 0 ? <p className="py-6 text-center">Ninguém com este nome na rodada.</p> : (
          <ChessRound
            venue={venue}
            boards={boards}
            people={people}
            tables={found}
            free={search ? [] : round.free}
            page={page}
            onPage={setPage}
            getPiece={(id, board) => ({ ...getResultPiece(round.games, id), ...(board !== null && { onPick: () => onOpen(board, true) }) })}
          />
        )}
        {isUntouched && isInCharge && <Footer><Extra onClick={onReopen}>Mudar os pares</Extra></Footer>}
      </>
    );
  }

  const shown = numberPages[page];
  return (
    <>
      <Top
        title={onLeave ? `Rodada ${number}` : missing === 0 ? 'Todas acabaram' : missing === 1 ? 'Falta 1 mesa' : `Faltam ${missing} mesas`}
        side={tournament.rounds.length === 1 ? <RoundCount number={number} rounds={rounds} /> : (
          <button type="button" className="flex min-h-11 items-center gap-1 rounded-lg border-2 border-input px-2" onClick={() => setIsChoosing(true)}>
            <RoundCount number={number} rounds={rounds} />
            <ChevronDown className="h-4 w-4" aria-label="Escolher outra rodada" />
          </button>
        )}
      />
      {notice}
      <QueueNotice onlyProblems />
      <div>
        {numberPages.length > 1 && (
          <PlanTabs surface="hall" label="Mesas">
            {numberPages.map(({ label, tables }, index) => (
              <PlanTab key={label} id={String(index)} label={label} isShown={index === page} isFull={!tables.some(isPlaying)} onClick={() => setPage(index)} />
            ))}
          </PlanTabs>
        )}
        {shown ? (
          <ChessTables
            venue={venue}
            tables={shown.tables.map(game => ({ number: getTurn(game.board, boards).table, mark: getMark(game), onPick: () => onOpen(game.board, false) }))}
          />
        ) : <p className="py-6 text-center">Nesta rodada só houve pontos sem jogo.</p>}
      </div>
      {!isInCharge && !onLeave && missing === 0 && (
        <p className="text-sm">{isRoundConfirmed(round) ? 'Já foi conferida. A próxima aparece aqui sozinha.' : 'Quem mostrou a rodada é quem confere.'}</p>
      )}
      <Footer>
        <Extra onClick={() => { setHasNames(true); setPage(findPage(listNamePages(round.games, round.free, boards), hall.board)); }}>Ver os nomes</Extra>
        {onLeave ? <Main onClick={onLeave}>Voltar</Main>
          : missing > 0 ? null
          : isInCharge ? <Main onClick={onCheck}>Conferir a rodada {number}</Main>
          : <Extra onClick={onTakeOver}>Assumir a rodada</Extra>}
      </Footer>
      {isChoosing && <RoundPicker rounds={tournament.rounds} shown={number} onPick={round => { setIsChoosing(false); onChooseRound(round); }} onClose={() => setIsChoosing(false)} />}
    </>
  );
}

interface RoundPickerProps {
  rounds: Tournament['rounds'];
  shown: number;
  onPick: (round: number) => void;
  onClose: () => void;
}

const RoundPicker = ({ rounds, shown, onPick, onClose }: RoundPickerProps) => (
  <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Qual rodada?</DialogTitle>
        <DialogDescription>Dá para corrigir as que já passaram.</DialogDescription>
      </DialogHeader>
      <ChoiceList
        label="Rodadas"
        value={String(shown)}
        choices={rounds.map((round, index) => ({
          value: String(index + 1),
          label: `Rodada ${index + 1}`,
          hint: isRoundConfirmed(round) ? 'Conferida' : isRoundDone(round) ? 'Falta conferir' : 'Jogando agora',
        })).reverse()}
        onPick={value => onPick(Number(value))}
      />
    </DialogContent>
  </Dialog>
);
