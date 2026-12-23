import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BarVenue } from '@/components/venue/BarVenue';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import type { ScoreChanges } from '@/lib/api/scores';
import {
  CHANCES, changeJump, CLEARED, describeRow, formatBar, formatShortBar, getCallKey, getCarried, getCurrentBar, getHeightMarks, getJumpers, getMisses, getNextColumn,
  isCleared, isOut, listColumns, listJumps, MISSED, SKIPPED, STOPPED, toJump, toStop,
} from '@/lib/heights';
import { DISQUALIFIED, getHeightKey, MISSED as NOT_PRESENT, SITUATION_KEY } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { HeightVenue } from '@/lib/venues';
import { BarPicker } from './BarPicker';
import { Finished, type NextStep } from './Finished';
import { HeightSheet } from './HeightSheet';
import { KeyHints } from './KeyHints';
import { LastSaved } from './LastSaved';
import { LauncherShell } from './LauncherShell';
import { getPersonLabel, PersonHeader, TurnLine } from './PersonHeader';
import { PersonPicker } from './PersonPicker';
import { SavedSlot } from './SavedSlot';
import { SheetColumns } from './SheetColumns';
import type { MarkEntry, Marks } from './useMarks';

/** Os dois botões da prova. Em celular alto, ainda maiores. */
const JUMP_CLASS = 'h-[72px] font-display text-[26px] font-bold [@media(min-height:720px)]:h-24 [@media(min-height:720px)]:text-3xl';

type Option = 'correct' | 'bar' | 'skip' | 'skipTwice' | 'leave' | 'missing' | 'disqualify' | 'other' | 'clear' | 'erase' | 'back';
type Question = 'options' | 'people' | 'bar' | 'disqualify' | 'end' | null;

interface HeightLauncherProps {
  title: string;
  place: HeightVenue;
  /** Em centímetros: onde a barra começa e quanto ela sobe */
  start: number;
  step: number;
  marks: Marks;
  /** Quem salta com esta barra, na ordem de chamada */
  entries: MarkEntry[];
  /** Onde fica guardada, no aparelho, a altura escolhida em que ninguém saltou ainda */
  barKey: string;
  isPaper: boolean;
  /** Só corrigir esta pessoa */
  editing?: string;
  next?: NextStep;
  onClose: () => void;
}

const readBar = (key: string): number | null => {
  try { return Number(localStorage.getItem(key)) || null; } catch { return null; }
};
const writeBar = (key: string, bar: number | null) => {
  try {
    if (bar) localStorage.setItem(key, String(bar));
    else localStorage.removeItem(key);
  } catch { /* Só vai perguntar a altura de novo se a página recarregar */ }
};

/** Salto em altura e com vara: a barra fica, e passam por ela todos os que ainda saltam */
export function HeightLauncher({ title, place, start, step, marks, entries, barKey, isPaper, editing: firstEditing, next, onClose }: HeightLauncherProps) {
  const [chosenBar, setChosenBar] = useState(() => readBar(barKey));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState(firstEditing ?? null);
  /** Na folha: a altura que está sendo preenchida, quando não é a próxima */
  const [column, setColumn] = useState<number | null>(null);
  const [postponed, setPostponed] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question>(null);
  /** Quem já foi chamado continua na tela, mesmo que outro juiz lance alguém nesse meio-tempo */
  const calledKey = useRef<string>();
  const barBefore = useRef<number | null>(null);
  usePauseRefresh(question !== null);

  const recorded = getCurrentBar(entries);
  const bar = Math.max(chosenBar ?? 0, recorded ?? 0) || start;
  const changeBar = (value: number | null) => { writeBar(barKey, value); setChosenBar(value); };

  const jumpers = getJumpers(entries, bar, postponed);
  const called = jumpers.find(entry => getCallKey(entry, bar) === calledKey.current && !postponed.includes(calledKey.current));
  const turn = jumpers.find(({ id }) => id === chosenId) ?? called ?? jumpers[0];
  calledKey.current = turn && getCallKey(turn, bar);

  const left = entries.filter(({ values }) => !isOut(values));
  const findEntry = (id: string | null) => marks.entries.find(entry => entry.id === id);
  const editing = findEntry(editingId);
  /** A linha da folha: quem está sendo corrigido ou, passando do papel, a próxima pessoa */
  const row = editing ?? (isPaper ? findEntry(chosenId) ?? left[0] : undefined);
  const person = row ?? turn;
  const own = person ? getHeightMarks(person.values) : [];
  const columns = listColumns(entries.map(({ values }) => values));
  /** A próxima altura da linha. Nula quando ela acabou. */
  const nextBar = row && !isOut(row.values) ? getNextColumn(row.values, columns, start, step) : null;
  // Corrigindo, uma altura nova só entra com o toque do juiz: ela subiria a barra da prova inteira
  const rowBar = column ?? (editing && own.length > 0 ? null : nextBar);

  const open = (update: { chosen?: string | null; editing?: string | null }) => {
    if (update.chosen !== undefined) setChosenId(update.chosen);
    if (update.editing !== undefined) setEditingId(update.editing);
    setColumn(null);
    setQuestion(null);
  };
  /** Correção aberta daqui de dentro: fechar volta para a chamada */
  const closeEditing = editing && !firstEditing ? () => open({ editing: null }) : onClose;
  useBackButton(editing && !firstEditing ? 1 : 0, closeEditing);
  const save = (entry: MarkEntry, changes: ScoreChanges, text: string, isTyped = false) => {
    if (!marks.save(entry.person.name, text, [{ athleteId: entry.id, changes }], isTyped)) return;
    barBefore.current = bar;
    // Só parar não prova que a barra já está aqui
    const jumped = changes[getHeightKey(bar)]?.text;
    if (!row && jumped && jumped !== STOPPED) changeBar(null);
    // Na folha, a pessoa fica até a linha dela acabar
    const after = { ...entry.values, ...Object.fromEntries(Object.entries(changes).filter(([, value]) => value)) } as MarkEntry['values'];
    open({ chosen: isPaper && !isOut(after) ? chosenId : null });
  };
  const undo = () => {
    marks.undo();
    calledKey.current = undefined;
    changeBar(barBefore.current);
    open({ chosen: null });
  };

  const texts = person && !row ? person.values[getHeightKey(bar)]?.text ?? '' : '';
  const jump = (text: string, label: string) => person && save(person, { ...toJump(bar, texts + text), [SITUATION_KEY]: null }, label);
  const answer = (text: string, isTyped?: boolean) => row && rowBar !== null &&
    save(row, changeJump(row.values, rowBar, text), text ? `${formatShortBar(rowBar)} ${text}` : `apagou ${formatShortBar(rowBar)}`, isTyped);
  const stop = (isTyped?: boolean) => person && save(person, row
    ? toJump(getNextColumn(row.values, columns, start, step), STOPPED)
    : toStop(person.values, bar, bar + step), 'não vai saltar mais', isTyped);
  const setSituation = (text: string, label: string, isTyped?: boolean) => person && save(person, { [SITUATION_KEY]: { value: 0, text } }, label, isTyped);
  /** A barra estava em outra altura: o que já foi lançado nela vai junto */
  const moveBar = (to: number) => {
    const moved = entries.filter(({ own }) => own[getHeightKey(bar)]);
    const changes = moved.map(({ id, own }) => ({ athleteId: id, changes: { [getHeightKey(bar)]: null, ...toJump(to, own[getHeightKey(bar)].text) } }));
    if (to !== bar && (moved.length === 0 || marks.save('Barra', `agora em ${formatBar(to)}`, changes))) {
      barBefore.current = bar;
      changeBar(to);
    }
    setQuestion(null);
  };
  const finish = () => {
    const nextBar = bar + step;
    if (marks.save('Prova', 'acabou', left.map(({ id, values }) => ({ athleteId: id, changes: toStop(values, bar, nextBar) })))) barBefore.current = bar;
    setQuestion(null);
  };

  const misses = person ? row && rowBar !== null ? getCarried(row.values, rowBar) : getMisses(own) : 0;
  const situation = person?.values[SITUATION_KEY]?.text;
  const saved = row && rowBar !== null && row.values[getHeightKey(rowBar)]?.text;
  const options: Choice<Option>[] = !person ? [
    { value: 'other', label: 'Corrigir a marca de alguém' },
    ...(recorded === bar ? [{ value: 'bar' as const, label: 'Mudar a altura da barra', hint: `Estava em ${formatBar(bar)}` }] : []),
  ] : [
    ...(!row && own.length > 0 ? [{ value: 'correct' as const, label: 'Corrigir uma altura', hint: describeRow(person.values) }] : []),
    ...(!row ? [{ value: 'bar' as const, label: 'Mudar a altura da barra', hint: `Agora em ${formatBar(bar)}` }] : []),
    ...((!row || rowBar !== null) && misses + 1 < CHANCES ? [{ value: 'skip' as const, label: 'Errou e deixou para a próxima', hint: 'O erro continua contando' }] : []),
    ...(row && rowBar !== null && misses + 2 < CHANCES ? [{ value: 'skipTwice' as const, label: 'Errou duas e deixou para a próxima' }] : []),
    ...(saved ? [{ value: 'clear' as const, label: 'Apagar esta altura', hint: `${formatBar(rowBar!)}: ${saved}` }] : []),
    { value: 'other', label: 'Escolher outra pessoa' },
    ...(situation ? [{ value: 'back' as const, label: `Tirar "${situation}"`, hint: 'Volta para a lista de chamada' }]
      : own.length > 0 ? isOut(person.values) ? [] : [{ value: 'leave' as const, label: 'Não vai saltar mais', hint: 'O que já passou continua valendo' }]
      : [{ value: 'missing' as const, label: NOT_PRESENT, hint: 'Sai da lista de chamada' }]),
    { value: 'disqualify', label: 'Desclassificar', hint: 'Fica sem resultado' },
    ...(row && own.length > 0 ? [{ value: 'erase' as const, label: 'Apagar a linha toda', hint: 'Para lançar de novo' }] : []),
  ];
  const pickOption = (option: Option) => {
    if (!person || option === 'other') setQuestion(option === 'bar' ? 'bar' : 'people');
    else if (option === 'bar' || option === 'disqualify') setQuestion(option);
    else if (option === 'correct') open({ editing: person.id });
    else if (option === 'skip') row ? answer(MISSED + SKIPPED) : jump(MISSED + SKIPPED, 'errou e deixou para a próxima');
    else if (option === 'skipTwice') answer(MISSED + MISSED + SKIPPED);
    else if (option === 'clear') answer('');
    else if (option === 'leave') stop();
    else if (option === 'missing') setSituation(NOT_PRESENT, 'não compareceu');
    else if (option === 'back') save(person, { [SITUATION_KEY]: null }, 'voltou para a chamada');
    else save(person, Object.fromEntries(own.map(mark => [getHeightKey(mark.bar), null])), 'linha apagada');
  };
  const pickPerson = (id: string) => {
    if (isPaper && !editing) open({ chosen: id });
    else if (!editing && jumpers.some(jumper => jumper.id === id)) open({ chosen: id });
    else open({ editing: id });
  };

  const listPeople = (list: MarkEntry[]) =>
    list.map(entry => ({ id: entry.id, number: entry.person.number, label: getPersonLabel(entry), hint: describeRow(entry.values) }));

  const dialogs = (
    <>
      {(question === 'options' || question === 'people' || question === 'bar') && (
        <Dialog open onOpenChange={isOpen => { if (!isOpen) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">
                {question === 'people' ? person && !row ? 'De quem é a vez?' : 'De quem é a linha?' : question === 'bar' ? 'Em que altura está a barra?' : person?.person.name ?? 'Mais opções'}
              </DialogTitle>
              <DialogDescription>
                {question === 'people' ? 'Toque na pessoa.' : question === 'options' ? formatBar(rowBar ?? bar)
                  : row || !entries.some(({ own: saved }) => saved[getHeightKey(bar)]) ? 'Ninguém foi lançado nesta altura ainda.' : 'As marcas desta altura vão junto.'}
              </DialogDescription>
            </DialogHeader>
            {question === 'options' && <ChoiceList label="Opções" choices={options} value={null} onPick={pickOption} />}
            {question === 'people' && (
              <PersonPicker people={listPeople(marks.entries)} onPick={pickPerson} />
            )}
            {question === 'bar' && (row && rowBar !== null ? (
              <BarPicker place={place} initial={rowBar} min={(own.filter(mark => mark.bar < rowBar).at(-1)?.bar ?? 0) + 1} getLabel={text => `Usar ${text}`} onPick={value => { setColumn(value); setQuestion(null); }} />
            ) : (
              <BarPicker place={place} initial={bar} min={(columns.filter(value => value < bar).at(-1) ?? 0) + 1} getLabel={text => `Usar ${text}`} onPick={moveBar} />
            ))}
          </DialogContent>
        </Dialog>
      )}
      {question === 'disqualify' && person && (
        <ConfirmDialog
          title="Desclassificar?"
          description={<><strong>{person.person.name}</strong> fica sem resultado e sai da lista de chamada. Dá para desfazer.</>}
          confirmLabel="Desclassificar"
          destructive
          onConfirm={() => setSituation(DISQUALIFIED, 'desclassificado')}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'end' && (
        <ConfirmDialog
          title="Acabou a prova?"
          description={<><strong>{left[0]?.person.name}</strong>{left.length > 1 && ` e mais ${left.length - 1}`} {left.length > 1 ? 'param' : 'para'} de saltar aqui. O que já {left.length > 1 ? 'passaram' : 'passou'} continua valendo.</>}
          confirmLabel="Acabou a prova"
          onConfirm={finish}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
  if (row) {
    const passed = entries.length - left.length;
    const jumps = rowBar === null ? [] : listJumps(getCarried(row.values, rowBar));
    const clears = jumps.filter(isCleared);
    return (
      <LauncherShell
        title={title}
        description={editing ? 'Toque em uma altura para corrigir' : `Folha: ${passed} de ${entries.length} já ${passed === 1 ? 'passada' : 'passadas'}`}
        screen={`folha ${editing ? 'de uma pessoa' : ''}`}
        size="columns"
        onClose={closeEditing}
      >
        <SheetColumns
          slot={<SavedSlot last={marks.last} hint={editing ? 'As alturas de cima saem se não puderem mais ter acontecido.' : 'Copie a linha da folha, uma altura de cada vez.'} onUndo={undo} />}
          people={listPeople(entries)}
          currentId={row.id}
          onPick={pickPerson}
          isPaused={question !== null}
        >
          <PersonHeader entry={row} />
          <HeightSheet
            entry={row}
            place={place}
            color={marks.entries.indexOf(row)}
            bar={rowBar}
            next={nextBar}
            onChooseBar={setColumn}
            onChangeBar={() => setQuestion('bar')}
            onAnswer={text => answer(text)}
          />
          <div className="mt-auto grid grid-cols-2 gap-2">
            {editing ? (
              <Button type="button" variant="outline" onClick={closeEditing}>Pronto</Button>
            ) : nextBar === null ? (
              <Button type="button" variant="ghost" onClick={() => open({ chosen: null })}>Voltar à ordem</Button>
            ) : own.length > 0 ? (
              <Button type="button" variant="ghost" onClick={() => stop()}>Acabou a linha</Button>
            ) : (
              <Button type="button" variant="ghost" onClick={() => setSituation(NOT_PRESENT, 'não compareceu')}>{NOT_PRESENT}</Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>Mais opções</Button>
          </div>
          <KeyHints
            isPaused={question !== null}
            hints={[
              ...(jumps.length === 0 ? [] : [
                { keys: clears.map((_, index) => String(index + 1)), label: 'em que tentativa passou', onPress: (key: string) => answer(clears[Number(key) - 1], true) },
                { keys: ['X'], label: 'não passou', onPress: () => answer(jumps[clears.length], true) },
                { keys: ['-'], label: 'não tentou', onPress: () => answer(SKIPPED, true) },
              ]),
              ...(editing || nextBar === null ? [] : own.length > 0
                ? [{ keys: ['R'], label: 'acabou a linha', onPress: () => stop(true) }]
                : [{ keys: ['F'], label: 'não compareceu', onPress: () => setSituation(NOT_PRESENT, 'não compareceu', true) }]),
            ]}
          />
        </SheetColumns>
        {dialogs}
      </LauncherShell>
    );
  }

  if (left.length === 0) {
    return (
      <LauncherShell title={title} description="Ninguém mais salta" screen="fim" onClose={onClose}>
        <Finished next={next} onClose={onClose} />
        {marks.last && <LastSaved {...marks.last} onUndo={undo} />}
      </LauncherShell>
    );
  }

  if (!person) {
    const gone = entries.filter(({ values }) => isOut(values) && getHeightMarks(values).at(-1)?.bar === bar).length;
    return (
      <LauncherShell
        title={title}
        description={`${left.length === 1 ? '1 continua' : `${left.length} continuam`}${gone > 0 ? `, ${gone} ${gone === 1 ? 'saiu' : 'saíram'} em ${formatBar(bar)}` : ''}`}
        screen="subir"
        onClose={onClose}
      >
        <SavedSlot last={marks.last} hint={`Ninguém mais salta em ${formatBar(bar)}.`} onUndo={undo} />
        <p className="pt-1 text-2xl font-bold">Para quanto vai a barra?</p>
        <BarPicker key={bar} place={place} initial={bar + step} min={bar + 1} getLabel={text => `Subir para ${text}`} onPick={changeBar} />
        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>Mais opções</Button>
          <Button type="button" variant="ghost" onClick={() => setQuestion('end')}>Acabou a prova</Button>
        </div>
        {dialogs}
      </LauncherShell>
    );
  }

  const after = jumpers.find(jumper => jumper !== person);
  return (
    <LauncherShell
      title={title}
      description={<TurnLine text={`${formatBar(bar)}, ${jumpers.length === 1 ? 'falta 1' : `faltam ${jumpers.length}`}`} after={after} />}
      screen="altura"
      size="columns"
      onClose={onClose}
    >
      <SheetColumns
        slot={<SavedSlot last={marks.last} hint="Toque em PASSOU ou DERRUBOU. A próxima pessoa já aparece." onUndo={undo} />}
        people={listPeople(entries)}
        currentId={person.id}
        onPick={pickPerson}
        isPaused={question !== null}
      >
        <PersonHeader entry={person} />
        <div className="field-slot">
          <BarVenue place={place} bar={bar} isWoman={person.person.isWoman} color={marks.entries.indexOf(person)} onPickBar={() => setQuestion('bar')} />
        </div>
        <ol className="grid grid-cols-3 gap-2" aria-label="Erros seguidos">
          {Array.from({ length: CHANCES }, (_, index) => (
            <li
              key={index}
              className={cn('flex h-12 items-center justify-center gap-2 rounded-lg border-2', index < misses ? 'border-red-700 bg-red-50 text-red-700' : index === misses ? 'border-primary bg-primary/10' : 'border-input bg-white')}
            >
              <span className="text-sm">{index + 1}ª</span>
              <strong className={cn(index < misses && 'font-display text-2xl')}>{index < misses ? <>X<span className="sr-only"> derrubou</span></> : index === misses ? 'agora' : '...'}</strong>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className={cn(JUMP_CLASS, 'border-2 border-red-700 text-red-700 hover:bg-red-50 hover:text-red-700')} onClick={() => jump(MISSED, misses + 1 === CHANCES ? 'saiu, com 3 erros' : 'derrubou')}>
            DERRUBOU
          </Button>
          <Button type="button" className={JUMP_CLASS} onClick={() => jump(CLEARED, `passou ${formatBar(bar)}`)}>PASSOU</Button>
        </div>
        <Button type="button" variant="outline" className="h-14 shrink-0 text-base" onClick={() => jump(SKIPPED, `deixou ${formatBar(bar)}`)}>Deixa para a próxima altura</Button>
        <div className="grid grid-cols-2 gap-2">
          {chosenId ? (
            <Button type="button" variant="ghost" onClick={() => open({ chosen: null })}>Voltar à ordem</Button>
          ) : (
            <Button type="button" variant="ghost" disabled={jumpers.length === 1} onClick={() => { const key = getCallKey(person, bar); setPostponed(list => [...list.filter(item => item !== key), key]); }}>Chamar depois</Button>
          )}
          <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>Mais opções</Button>
        </div>
      </SheetColumns>
      {dialogs}
    </LauncherShell>
  );
}
