import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ChessRound, type NamedTable } from '@/components/venue/ChessRound';
import { arrangeSeats, fillSeats, getBoard, getColor, readSeats, type Round } from '@/lib/boardGames';
import type { Runner } from '@/lib/heats';
import { getFirstName, abbreviateName } from '@/lib/names';
import type { Draft } from './draft';
import { Outside } from './Outside';
import { type Desk, Extra, Footer, Main, RoundCount, Top } from './parts';

interface AttendanceProps {
  desk: Desk;
  /** Quem a organização já sentou */
  seated: Runner[];
  draft: Draft;
  onChange: (change: Partial<Draft>) => void;
  getRounds: (count: number) => number;
  onStart: (round: Round, rounds: number, absent: string[]) => void;
  /** Não veio gente bastante: só fica gravado quem faltou */
  onGiveUp: (absent: string[]) => void;
}

/** Cada mesa com quem a organização pôs nela, também com cadeira vazia */
function toTables(seats: Map<string, number>): NamedTable[] {
  const tables = new Map<number, NamedTable>();
  seats.forEach((seat, id) => tables.set(getBoard(seat), { ...tables.get(getBoard(seat)), board: getBoard(seat), [getColor(seat)]: id }));
  return [...tables.values()].sort((a, b) => a.board - b.board);
}

/** 1. Quem faltou. Todos começam presentes. */
export function Attendance({ desk, seated, draft, onChange, getRounds, onStart, onGiveUp }: AttendanceProps) {
  const { venue, boards, people, getName } = desk;
  const everyone = [...people.values()];
  const size = boards * 2;
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<'waiting' | 'start' | null>(null);
  const [drawn] = useState(() => draft.places ?? (seated.length === 0 ? fillSeats({ runners: [], people: everyone, size, everyone }) : []));
  const places = draft.places ?? drawn;
  // O sorteio feito aqui não pode mudar se a página recarregar
  useEffect(() => {
    if (!draft.places) onChange({ places: drawn });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seats = readSeats({ size, places: [...seated, ...places] });
  const absent = draft.removed;
  const present = new Map([...seats].filter(([id]) => !absent.includes(id)));
  const arranged = arrangeSeats(present, boards);
  const waiting = everyone.filter(({ id }) => !seats.has(id));
  // Quem ficou sem mesa também não veio. Se chegar, entra na rodada 2.
  const missing = everyone.filter(({ id }) => !present.has(id)).map(({ id }) => id);
  const mustArrange = arranged.moved.length > 0 && !draft.isArranged;
  const rounds = getRounds(present.size);
  const start = () => onStart(arranged, rounds, missing);

  return (
    <>
      <Top title={draft.isArranged ? 'Quem mudou de mesa' : 'Quem faltou?'} side={present.size > 1 && <RoundCount number={1} rounds={rounds} />} />
      <ChessRound
        venue={venue}
        boards={boards}
        people={people}
        tables={draft.isArranged ? arranged.games : toTables(seats)}
        free={draft.isArranged ? arranged.free : []}
        page={page}
        onPage={setPage}
        getPiece={id => {
          if (draft.isArranged) return arranged.moved.includes(id) ? { tone: 'you', detail: 'Mudou de mesa' } : {};
          const isAbsent = absent.includes(id);
          return {
            onPick: () => onChange({ removed: isAbsent ? absent.filter(other => other !== id) : [...absent, id] }),
            ...(isAbsent && { name: abbreviateName(getName(id)), tone: 'muted', action: 'Faltou' }),
          };
        }}
        getEmptyDetail={id => arranged.moved.length === 0 && arranged.free.some(point => point.id === id) ? `${getFirstName(getName(id))} folga` : undefined}
      />
      {present.size < 2 && <p role="alert">{present.size === 1 ? `Só ${getName([...present.keys()][0])} veio. Não há disputa.` : 'Ninguém veio. Não há disputa.'}</p>}
      <Footer>
        {draft.isArranged && <Extra onClick={() => onChange({ isArranged: false })}>Voltar</Extra>}
        {!draft.isArranged && waiting.length > 0 && <Extra onClick={() => setDialog('waiting')}>Sem mesa ({waiting.length})</Extra>}
        {present.size < 2 ? <Main onClick={() => onGiveUp(missing)}>Guardar quem faltou</Main>
          : mustArrange ? <Main onClick={() => { onChange({ isArranged: true }); setPage(0); }}>Arrumar as mesas</Main>
          : <Main onClick={waiting.length > 0 ? () => setDialog('start') : start}>Começar a rodada 1</Main>}
      </Footer>
      {dialog === 'waiting' && (
        <Outside
          text="Toque na pessoa e ela ganha uma mesa."
          people={waiting.map(({ id, name, number, branchName }) => ({ id, label: name, number, hint: [number && `Nº ${number}`, branchName].filter(Boolean).join(', ') }))}
          onClose={() => setDialog(null)}
          onPick={id => {
            const runners = [...seated, ...places].filter(place => !absent.includes(place.id));
            onChange({ places: [...places, ...fillSeats({ runners, people: everyone.filter(person => person.id === id), size, everyone })] });
            setDialog(null);
          }}
        />
      )}
      {dialog === 'start' && (
        <ConfirmDialog
          title={waiting.length === 1 ? `Começar sem ${getFirstName(waiting[0].name)}?` : `Começar sem ${waiting.length} pessoas?`}
          description={`${waiting.length === 1 ? 'Está sem mesa e fica como quem não veio. Se chegar, entra' : 'Elas estão sem mesa e ficam como quem não veio. Se chegarem, entram'} na rodada 2.`}
          confirmLabel="Começar assim"
          onConfirm={() => { setDialog(null); start(); }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
