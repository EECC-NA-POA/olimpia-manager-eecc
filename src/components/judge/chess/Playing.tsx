import { type ReactNode, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PlanTab, PlanTabs } from '@/components/plan/PlanTabs';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChessTables, type TableMark } from '@/components/venue/ChessHall';
import { ChessRound, useNamesPerPage } from '@/components/venue/ChessRound';
import { useIsMobile } from '@/hooks/use-mobile';
import { useBackButton } from '@/hooks/useBackButton';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { type Game, getTurn, isRoundConfirmed, isRoundDone, type Round, type Tournament } from '@/lib/boardGames';
import { listNamePages, paginate, type TablePage } from '@/lib/chessTables';
import { matchesSearch } from '@/lib/text';
import { QueueNotice } from '../QueueNotice';
import { type Desk, Extra, Footer, getResultPiece, Main, RoundCount, Top } from './parts';
import { t } from '@/i18n/t';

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

/** 2. O salão, com a rodada andando ou uma que já passou. Com poucas mesas, os nomes já ficam nele. */
export function Playing({ desk, number, rounds, notice, hall, onOpen, onChooseRound, onCheck, onTakeOver, onReopen, onLeave }: PlayingProps) {
  const { tournament, boards, venue, isInCharge, getName, people } = desk;
  const round = tournament.rounds[number - 1];
  const numberPages = paginate(round.games, boards, useIsMobile() ? 20 : 40);
  const namePages = listNamePages(round.games, round.free, boards, useNamesPerPage());
  const isSmall = namePages.length === 1;
  const [hasNames, setHasNames] = useState(hall.hasNames && !isSmall);
  const [page, setPage] = useState(() => findPage(hasNames ? namePages : numberPages, hall.board));
  const [search, setSearch] = useState('');
  const [isChoosing, setIsChoosing] = useState(false);
  const missing = round.games.filter(isPlaying).length;
  const isUntouched = round.games.every(({ outcome, hasConflict }) => outcome === null && !hasConflict);
  const showNames = (isShown: boolean) => {
    ignoreSecondTap();
    setHasNames(isShown);
    setSearch('');
    setPage(findPage(isShown ? namePages : numberPages, hall.board));
  };
  useBackButton(hasNames ? 1 : 0, () => showNames(false));

  const reopen = !onLeave && isInCharge && isUntouched && <Extra onClick={onReopen}>{t('Mudar os pares')}</Extra>;
  const check = !onLeave && isInCharge && missing === 0 && <Main onClick={onCheck}>{t`Conferir a rodada ${number}`}</Main>;
  /** Quem ajuda não confere: por que o botão não está ali */
  const waiting = !onLeave && !isInCharge && missing === 0
    && (isRoundConfirmed(round) ? t('Já foi conferida. A próxima aparece aqui sozinha.') : t('Quem mostrou a rodada é quem confere.'));
  const drawNames = (tables: Game[], free: Round['free']) => (
    <ChessRound
      venue={venue}
      boards={boards}
      people={people}
      tables={tables}
      free={free}
      page={page}
      onPage={setPage}
      getPiece={(id, board) => ({ ...getResultPiece(round.games, id), ...(board !== null && { onPick: () => onOpen(board, hasNames) }) })}
      getAlert={({ board }) => tables.find(game => game.board === board)!.hasConflict ? t`Mesa ${getTurn(board, boards).table}: dúvida` : undefined}
    />
  );

  if (hasNames) {
    const found = round.games.filter(({ white, black }) => [white, black].some(id => matchesSearch(getName(id), search)));
    return (
      <>
        <div className="flex h-12 shrink-0 items-center gap-1 pr-9">
          <Button type="button" variant="ghost" size="icon" className="-ml-3 h-11 w-11 shrink-0" onClick={() => showNames(false)} aria-label={t('Voltar')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 max-w-md flex-1"><SearchInput label={t('Achar pelo nome')} value={search} onChange={value => { setSearch(value); setPage(0); }} /></div>
        </div>
        {found.length === 0 ? <p className="py-6 text-center">{t('Ninguém com este nome na rodada.')}</p> : drawNames(found, search ? [] : round.free)}
        <QueueNotice onlyProblems />
        {/* Embaixo, para nada mudar de lugar quando o aviso some */}
        <Footer>{reopen || check || <div className="flex-1">{notice}</div>}</Footer>
      </>
    );
  }

  // Outro juiz pode mudar os pares, e a aba aberta deixar de existir
  const open = Math.min(page, numberPages.length - 1);
  return (
    <>
      <Top
        title={onLeave ? t`Rodada ${number}` : missing === 0 ? t('Todas acabaram') : missing === 1 ? t('Falta 1 mesa') : t`Faltam ${missing} mesas`}
        side={tournament.rounds.length === 1 ? <RoundCount number={number} rounds={rounds} /> : (
          <button type="button" className="flex min-h-11 items-center gap-1 rounded-lg border-2 border-input px-2" onClick={() => setIsChoosing(true)}>
            <RoundCount number={number} rounds={rounds} />
            <ChevronDown className="h-4 w-4" aria-label={t('Escolher outra rodada')} />
          </button>
        )}
      />
      {notice}
      <QueueNotice onlyProblems />
      {isSmall ? drawNames(round.games, round.free) : (
        <div>
          {numberPages.length > 1 && (
            <PlanTabs surface="hall" label={t('Mesas')}>
              {numberPages.map(({ label, tables }, index) => (
                <PlanTab key={label} id={String(index)} label={label} isShown={index === open} isFull={!tables.some(isPlaying)} onClick={() => setPage(index)} />
              ))}
            </PlanTabs>
          )}
          <ChessTables
            venue={venue}
            tables={numberPages[open].tables.map(game => ({ number: getTurn(game.board, boards).table, mark: getMark(game), onPick: () => onOpen(game.board, false) }))}
          />
        </div>
      )}
      {!isSmall && waiting && <p className="text-sm">{waiting}</p>}
      <Footer>
        {isSmall ? reopen : <Extra onClick={() => showNames(true)}>{t('Ver os nomes')}</Extra>}
        {check}
        {onLeave && <Main onClick={onLeave}>{t('Voltar')}</Main>}
        {waiting && <Extra onClick={onTakeOver}>{t('Assumir a rodada')}</Extra>}
        {isSmall && waiting && <p className="min-w-0 flex-1 self-center text-sm leading-[18px]">{waiting}</p>}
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
        <DialogTitle>{t('Qual rodada?')}</DialogTitle>
        <DialogDescription>{t('Dá para corrigir as que já passaram.')}</DialogDescription>
      </DialogHeader>
      <ChoiceList
        label={t('Rodadas')}
        value={String(shown)}
        choices={rounds.map((round, index) => ({
          value: String(index + 1),
          label: t`Rodada ${index + 1}`,
          hint: isRoundConfirmed(round) ? t('Conferida') : isRoundDone(round) ? t('Falta conferir') : t('Jogando agora'),
        })).reverse()}
        onPick={value => onPick(Number(value))}
      />
    </DialogContent>
  </Dialog>
);
