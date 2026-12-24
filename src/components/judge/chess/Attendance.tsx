import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ChessRound, type NamedTable } from '@/components/venue/ChessRound';
import { useBackButton } from '@/hooks/useBackButton';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { arrangeSeats, fillSeats, getBoard, getColor, readSeats, type Round } from '@/lib/boardGames';
import type { Runner } from '@/lib/heats';
import { abbreviateName, getFirstName } from '@/lib/names';
import type { Draft } from './draft';
import { Outside } from './Outside';
import { type Desk, Extra, Footer, Main, RoundCount, Top } from './parts';
import { bit, t } from '@/i18n/t';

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
  /** Mudando os pares da rodada 1: deixa como estava */
  onBack?: () => void;
}

/** Cada mesa com quem a organização pôs nela, também com cadeira vazia */
function toTables(seats: Map<string, number>): NamedTable[] {
  const tables = new Map<number, NamedTable>();
  seats.forEach((seat, id) => tables.set(getBoard(seat), { ...tables.get(getBoard(seat)), board: getBoard(seat), [getColor(seat)]: id }));
  return [...tables.values()].sort((a, b) => a.board - b.board);
}

/** 1. Quem faltou. Todos começam presentes. */
export function Attendance({ desk, seated, draft, onChange, getRounds, onStart, onGiveUp, onBack }: AttendanceProps) {
  const { venue, boards, people, getName } = desk;
  const everyone = [...people.values()];
  const size = boards * 2;
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<'waiting' | 'start' | null>(null);
  const hasPlan = seated.length > 0;
  const [drawn] = useState(() => hasPlan ? [] : fillSeats({ runners: [], people: everyone, size, everyone }));
  const places = draft.isDrawn && hasPlan ? [] : draft.places ?? drawn;
  // O sorteio feito aqui não pode mudar se a página recarregar
  useEffect(() => {
    if (!draft.places) onChange({ places: drawn, isDrawn: !hasPlan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useBackButton(draft.isArranged ? 1 : 0, () => onChange({ isArranged: false }));

  const absent = draft.removed;
  // Uma pessoa por cadeira. Quem faltou perde a dele para quem chegou e, se aparecer, está em "Sem mesa".
  const taken = new Set<number>();
  const seats = new Map([...readSeats({ size, places: [...seated, ...places] })]
    .sort(([a], [b]) => Number(absent.includes(a)) - Number(absent.includes(b)))
    .filter(([, seat]) => !taken.has(seat) && taken.add(seat)));
  const present = new Map([...seats].filter(([id]) => !absent.includes(id)));
  const arranged = arrangeSeats(present, boards);
  const waiting = everyone.filter(({ id }) => !seats.has(id));
  /** Quem já foi marcado como falta não precisa de pergunta */
  const forgotten = waiting.filter(({ id }) => !absent.includes(id));
  // Quem ficou sem mesa também não veio. Se chegar, entra na rodada 2.
  const missing = everyone.filter(({ id }) => !present.has(id)).map(({ id }) => id);
  const mustArrange = arranged.moved.length > 0 && !draft.isArranged;
  const rounds = getRounds(present.size);
  const start = () => onStart(arranged, rounds, missing);

  return (
    <>
      <Top
        title={draft.isArranged ? t('Quem mudou de mesa') : t('Toque em quem faltou')}
        onBack={draft.isArranged ? undefined : onBack}
        side={draft.isArranged && <RoundCount number={1} rounds={rounds} />}
      />
      <ChessRound
        venue={venue}
        boards={boards}
        people={people}
        tables={draft.isArranged ? arranged.games : toTables(seats)}
        free={draft.isArranged ? arranged.free : []}
        page={page}
        onPage={setPage}
        getPiece={id => {
          if (draft.isArranged) return arranged.moved.includes(id) ? { tone: 'you', detail: t('Mudou de mesa') } : {};
          const isAbsent = absent.includes(id);
          return {
            onPick: () => { ignoreSecondTap(); onChange({ removed: isAbsent ? absent.filter(other => other !== id) : [...absent, id] }); },
            ...(isAbsent && { name: abbreviateName(getName(id)), tone: 'muted', action: t('Faltou') }),
          };
        }}
        getEmptyDetail={id => arranged.moved.length === 0 && arranged.free.some(point => point.id === id) ? t`${getFirstName(getName(id))} folga` : undefined}
      />
      {present.size < 2 && <p role="alert">{present.size === 1 ? t`Só ${getName([...present.keys()][0])} veio. Não há disputa.` : t('Ninguém veio. Não há disputa.')}</p>}
      <Footer>
        {draft.isArranged && <Extra onClick={() => onChange({ isArranged: false })}>{t('Voltar')}</Extra>}
        {!draft.isArranged && waiting.length > 0 && <Extra onClick={() => setDialog('waiting')}>{t`Sem mesa (${waiting.length})`}</Extra>}
        {present.size < 2 ? <Main onClick={() => onGiveUp(missing)}>{t('Guardar quem faltou')}</Main>
          : mustArrange ? <Main onClick={() => { onChange({ isArranged: true }); setPage(0); }}>{t('Arrumar as mesas')}</Main>
          : <Main onClick={forgotten.length > 0 ? () => setDialog('start') : start}>{t('Começar a rodada 1')}</Main>}
      </Footer>
      {dialog === 'waiting' && (
        <Outside
          text={t('Toque na pessoa e ela ganha uma mesa.')}
          people={waiting.map(({ id, name, number, branchName }) => ({
            id, label: name, number, hint: absent.includes(id) ? t('Você marcou que faltou') : [number && t`Nº ${number}`, branchName].filter(Boolean).join(', '),
          }))}
          onClose={() => setDialog(null)}
          onPick={id => {
            const runners = [...present].map(([id, lane]) => ({ id, heat: 1, lane }));
            const seat = fillSeats({ runners, people: everyone.filter(person => person.id === id), size, everyone });
            onChange({ places: [...places.filter(place => place.id !== id), ...seat], isDrawn: !hasPlan, removed: absent.filter(other => other !== id) });
            setDialog(null);
          }}
        />
      )}
      {dialog === 'start' && (
        <ConfirmDialog
          title={forgotten.length === 1 ? t`Começar sem ${getFirstName(forgotten[0].name)}?` : t`Começar sem ${forgotten.length} pessoas?`}
          description={t`${forgotten.length === 1 ? bit`Está sem mesa e fica como quem não veio. Se chegar, entra` : bit`Elas estão sem mesa e ficam como quem não veio. Se chegarem, entram`} na rodada 2.`}
          confirmLabel={t('Começar assim')}
          onConfirm={() => { setDialog(null); start(); }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
