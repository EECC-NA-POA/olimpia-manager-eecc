import { useEffect, useState } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { useBackButton } from '@/hooks/useBackButton';
import {
  type Arrival, arriveOnPaper, depart, getGroup, getStartAt, giveLine, hasArrived, keepNumber, listTurns, type Racer, readLine, readTimeDigits, showTime, undoLine,
} from '@/lib/finish';
import { describeTurn } from '@/lib/planText';
import { cn } from '@/lib/utils';
import { MeasureKeypad } from '../MeasureKeypad';
import { PersonPicker } from '../PersonPicker';
import { nameRacer } from './finishText';
import type { Finish } from './useFinish';
import { bit, rich, t } from '@/i18n/t';

const TITLE = 'font-display text-[26px] font-bold leading-tight';
const SCROLL = '-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1';
const MINUTE_MS = 60_000;
const CLOCKS: Choice<'reset' | 'single'>[] = [
  { value: 'reset', label: t('Sim'), hint: t('Cada uma começou do zero') },
  { value: 'single', label: t('Não'), hint: t('É um relógio só, desde a primeira') },
];

interface PaperStepProps {
  finish: Finish;
  onClosing: () => void;
}

/** Em que hora cada onda saiu, pelo relógio da folha. Com uma largada só, não há o que perguntar. */
export function PaperStep({ finish, onClosing }: PaperStepProps) {
  const { draft, change, racers, text, isReady } = finish;
  const [digits, setDigits] = useState('');
  const pending = listTurns(draft, racers).filter(turn => turn.racers.some(racer => getStartAt(draft, racer) === undefined));
  const hasStarted = draft.starts.length > 0;
  const start = (turns: typeof pending) => change(current => turns.reduce(
    (next, turn) => depart(next, turn, 0),
    // Na folha o tempo já vem contado: o relógio do celular não entra
    { ...current, start: { mono: 0, wall: 0 }, before: finish.settled },
  ));
  const isSingle = isReady && !hasStarted && pending.length === 1;
  useEffect(() => { if (isSingle) start(pending); });

  if (!isReady || isSingle) return <p className="py-10 text-center">{t('Carregando quem correu...')}</p>;
  if (!hasStarted) {
    return pending.length === 0 ? <p className="py-10 text-center">{t('Ninguém nesta prova ainda.')}</p> : (
      <>
        <p className={TITLE}>{t`O relógio da folha zerou em cada ${text.turn.one}?`}</p>
        <ChoiceList label={t('Relógio da folha')} choices={CLOCKS} value={null} onPick={clock => start(clock === 'reset' ? pending : pending.slice(0, 1))} />
      </>
    );
  }
  const save = () => { if (digits) { change(current => depart(current, pending[0], Number(digits) * MINUTE_MS)); setDigits(''); } };
  return (
    <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
      <PaperSheet finish={finish} />
      <div className="flex min-h-0 min-w-0 flex-col gap-2">
        {pending.length === 0 ? <PaperLine finish={finish} onClosing={onClosing} /> : (
          <>
            <p className={TITLE}>{t`Quantos minutos depois da primeira saiu a ${describeTurn(text, pending[0].wave ?? 1)}?`}</p>
            <p className="my-auto text-center font-display text-6xl font-bold tabular-nums" aria-live="polite">{t`${digits || 0} min`}</p>
            <MeasureKeypad digits={digits} onChange={setDigits} onEnter={save} isPaused={false} maxDigits={3} />
            <Button className="h-14 shrink-0 text-lg font-bold" disabled={!digits} onClick={save}>{digits ? t`Saiu ${digits} min depois` : t('Digite os minutos')}</Button>
          </>
        )}
      </div>
    </div>
  );
}

const readRow = ({ racers, results, decimals }: Finish, { owner, number, at }: Arrival) => {
  const racer = racers.find(({ key }) => key === owner);
  return { name: racer ? nameRacer(racer) : number ? t`número ${number}` : t('sem dono'), time: showTime(results.get(owner ?? '')?.ms ?? at, decimals) };
};
const showRow = (row: HTMLElement | null) => row?.scrollIntoView({ block: 'nearest' });

/** No computador, a folha até aqui, para comparar com a de papel */
function PaperSheet({ finish }: { finish: Finish }) {
  const { arrivals } = finish.draft;
  return (
    <div className="relative hidden rounded-lg border lg:block">
      {arrivals.length === 0 && <p className="flex h-full items-center justify-center p-6 text-center text-gray-700">{t('Cada linha que você salvar aparece aqui, para comparar com o papel.')}</p>}
      <ol aria-label={t('Linhas passadas')} className="absolute inset-0 overflow-y-auto p-2">
        {arrivals.map((arrival, index) => {
          const { name, time } = readRow(finish, arrival);
          return (
            <li key={arrival.id} ref={showRow} className="flex items-baseline gap-3 rounded px-2 py-1.5 even:bg-muted">
              <span className="w-7 shrink-0 text-right text-sm tabular-nums text-gray-700">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <strong className="shrink-0 tabular-nums">{time}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** "2512" → "25:12", como a pessoa digita: pela direita */
function showDigits(digits: string, decimals: number): string {
  const typed = digits.padStart(3 + decimals, '0');
  const whole = typed.slice(0, typed.length - decimals);
  const hours = Number(whole.slice(0, -4));
  const minutes = hours > 0 ? `${hours}:${whole.slice(-4, -2)}` : Number(whole.slice(0, -2));
  return `${minutes}:${whole.slice(-2)}${decimals > 0 ? `,${typed.slice(-decimals)}` : ''}`;
}

/** Uma linha da folha por vez: de quem é e o tempo, na ordem em que estão */
function PaperLine({ finish, onClosing }: PaperStepProps) {
  const { draft, change, racers, races, raceNames, text, decimals } = finish;
  const [digits, setDigits] = useState('');
  /** De quem é a linha: a pessoa, ou o número que não é de ninguém */
  const [owner, setOwner] = useState<{ racer: Racer } | { number: string } | null>(null);
  const [view, setView] = useState<'find' | 'several' | 'lower' | null>(null);

  const go = (next: typeof owner) => { setOwner(next); setDigits(''); setView(null); };
  useBackButton(Number(!!owner) + Number(!!view), () => view ? setView(null) : go(null));
  const describe = (racer: Racer) => [races.length > 1 && raceNames.get(racer.raceId)!.name, finish.getEntrant(racer).branchName].filter(Boolean).join(', ');
  const find = (key?: string) => racers.find(racer => racer.key === key);
  const lineNumber = draft.arrivals.length + 1;
  const last = draft.arrivals.at(-1);
  const lastRow = last && readRow(finish, last);

  if (!owner) {
    const line = readLine(draft, racers, digits, undefined, Infinity);
    const isOdd = ['unknown', 'several', 'arrived'].includes(line.kind);
    const pick = (racer: Racer) => {
      // Sem onda na montagem, mas está na folha: correu com a primeira
      if (racer.isUnplaced) {
        const { wave } = racers.find(other => other.raceId === racer.raceId && other.wave !== null)!;
        change(current => ({ ...current, waves: { ...current.waves, [racer.key]: wave! } }));
      }
      go({ racer });
    };
    const confirm = () => {
      if (line.kind === 'several') setView('several');
      else if (line.kind === 'unknown') go({ number: digits });
      else if ('racer' in line) pick(line.racer);
    };
    const getLabel = () => {
      if (line.kind === 'several') return t`Mais de uma pessoa com o ${digits}`;
      if (line.kind === 'unknown') return t`Ninguém com o ${digits}. Guardar assim`;
      if (line.kind === 'arrived') return t`${nameRacer(line.racer)} já tem ${finish.showResult(line.racer) ?? line.racer.saved ?? showTime(0, decimals)}. Trocar`;
      return 'racer' in line ? t`OK, ${nameRacer(line.racer)}` : t('Digite o número');
    };
    if (view) {
      const people = view === 'several' && line.kind === 'several' ? line.racers : racers.filter(racer => !hasArrived(draft, racer));
      return (
        <>
          <div className={SCROLL}>
            <PersonPicker people={people.map(racer => ({ id: racer.key, label: nameRacer(racer), hint: describe(racer), number: racer.number }))} onPick={key => pick(find(key)!)} />
          </div>
          <Button variant="outline" className="h-12 shrink-0" onClick={() => setView(null)}>{t('Voltar')}</Button>
        </>
      );
    }
    return (
      <>
        <div className="flex min-h-12 shrink-0 items-center justify-between gap-2 rounded-lg bg-primary/10 pl-3 text-sm">
          {lastRow ? (
            <>
              <p role="status" className="flex min-w-0 gap-1.5"><span className="truncate">{t`Linha ${lineNumber - 1}: ${lastRow.name}`}</span><strong className="shrink-0">{lastRow.time}</strong></p>
              <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary underline" onClick={() => { change(current => undoLine(current, Date.now())); go(null); }}>
                <Undo2 className="mr-1 h-4 w-4" />{t('Desfazer')}
              </Button>
            </>
          ) : <p>{t('Passe a folha na ordem em que ela está.')}</p>}
        </div>
        <div className="my-auto text-center">
          <p className="text-lg">{t`Linha ${lineNumber}: qual o número?`}</p>
          <p className={cn('font-display text-6xl font-bold tabular-nums', !digits && 'text-gray-500')} aria-live="polite">{digits || '0'}</p>
          <p className="min-h-5 truncate text-sm">{'racer' in line && describe(line.racer)}</p>
        </div>
        <MeasureKeypad
          digits={digits}
          onChange={value => {
            setDigits(value);
            if (value && readLine(draft, racers, value, undefined, Infinity).kind === 'unknown') finish.refreshPeople();
          }}
          onEnter={confirm}
          isPaused={false}
        />
        <Button className={cn('h-14 shrink-0 text-lg font-bold', isOdd && 'bg-amber-100 text-amber-950 ring-2 ring-inset ring-amber-500 hover:bg-amber-200')} disabled={line.kind === 'idle' || line.kind === 'typing'} onClick={confirm}>
          <span className="truncate">{getLabel()}</span>
        </Button>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <Button variant="ghost" className="h-12 px-1" onClick={() => setView('find')}>{t('Achar pelo nome')}</Button>
          <Button variant="outline" className="h-12 px-1 font-semibold" disabled={!last} onClick={onClosing}>{t('Acabou a folha')}</Button>
        </div>
      </>
    );
  }

  const racer = 'racer' in owner ? find(owner.racer.key) : undefined;
  const startAt = racer ? getStartAt(draft, racer) ?? 0 : 0;
  const ms = readTimeDigits(digits, decimals);
  const isEarly = ms !== null && ms <= startAt;
  /** Com o relógio zerado em cada onda, as linhas de ondas diferentes não se comparam */
  const isReset = draft.starts.length > 1 && draft.starts.every(({ at }) => at === 0);
  const above = isReset && racer ? draft.arrivals.filter(({ owner: key }) => { const other = find(key); return other && getGroup(other) === getGroup(racer); }).at(-1) : last;
  const save = (at: number) => {
    change(current => {
      const next = arriveOnPaper(current, at);
      return 'number' in owner ? keepNumber(next, next.count, owner.number) : giveLine(next, next.count, owner.racer.key, Date.now());
    });
    go(null);
  };
  const confirm = () => {
    if (ms === null || isEarly) return;
    if (above && ms < above.at && view !== 'lower') setView('lower');
    else save(ms);
  };
  const getHelp = () => {
    if (!digits) return t`Digite pela direita: ${decimals === 0 ? bit`2512 é 25:12` : decimals === 1 ? bit`2034 é 2:03,4` : bit`13245 é 1:32,45`}.`;
    if (ms === null) return t('Os segundos e os minutos vão até 59.');
    return isEarly && racer?.wave ? t`A ${describeTurn(text, racer.wave)} saiu depois disso.` : '';
  };
  const shown = showDigits(digits, decimals);
  return (
    <>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="h-12 w-12 shrink-0" aria-label={t('Voltar para o número')} onClick={() => go(null)}><ArrowLeft className="h-6 w-6" /></Button>
        <p className="min-w-0 truncate font-display text-2xl font-bold">{t`Linha ${lineNumber}: ${'number' in owner ? bit`número ${owner.number}` : nameRacer(owner.racer)}`}</p>
      </div>
      <div className="my-auto text-center">
        <p className="text-lg">{t('Qual o tempo?')}</p>
        <p className={cn('font-display text-6xl font-bold tabular-nums', !digits && 'text-gray-500')} aria-live="polite">{shown}</p>
        <p className="min-h-6">{getHelp()}</p>
      </div>
      {view === 'lower' && above ? (
        <div className="flex min-h-80 shrink-0 flex-col justify-end gap-3 rounded-lg bg-amber-100 p-4 text-amber-950">
          <p className="my-auto text-center text-lg">{rich`${<strong>{bit`${shown} é menor que o da linha de cima`}</strong>}, ${showTime(above.at, decimals)}. Está assim na folha?`}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button autoFocus variant="outline" className="h-14 bg-white text-base" onClick={() => { setView(null); setDigits(''); }}>{t('Corrigir')}</Button>
            <Button className="h-14 text-base font-bold" onClick={confirm}>{t('Está assim')}</Button>
          </div>
        </div>
      ) : (
        <>
          <MeasureKeypad digits={digits} onChange={setDigits} onEnter={confirm} isPaused={false} maxDigits={5 + decimals} />
          <Button className="h-14 shrink-0 text-xl font-bold tabular-nums" disabled={ms === null || isEarly} onClick={confirm}>{digits ? t`Salvar ${shown}` : t('Digite o tempo')}</Button>
          <Button variant="ghost" className="h-12 shrink-0" disabled={!last || last.at <= startAt} onClick={() => save(last!.at)}>{t('Mesmo tempo do de cima')}</Button>
        </>
      )}
    </>
  );
}
