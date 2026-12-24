import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MarksStrip } from '@/components/venue/MarksStrip';
import { getScale, type MarkPlace, MarksVenue } from '@/components/venue/MarksVenue';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useSessionDraft } from '@/hooks/useSessionDraft';
import type { Score, ScoreChanges } from '@/lib/api/scores';
import {
  digitsToMeters, formatMeters, getBest, getDoubt, getNextTurn, getTurnKey, listMarks, suggestFinalists, type Turn,
} from '@/lib/attempts';
import { DISQUALIFIED, formatSaved, FOUL, type getCalculation, MISSED, PASS, SITUATION_KEY } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { Finished, type NextStep } from './Finished';
import { FinalistPicker } from './FinalistPicker';
import { KeyHints } from './KeyHints';
import { LastSaved } from './LastSaved';
import { LauncherShell } from './LauncherShell';
import { MeasureKeypad } from './MeasureKeypad';
import { getPersonLabel, PersonHeader, TurnLine } from './PersonHeader';
import { PersonPicker } from './PersonPicker';
import { SavedSlot } from './SavedSlot';
import { SheetColumns } from './SheetColumns';
import type { MarkEntry, Marks } from './useMarks';
import { bit, rich, t, tAs, tSaved } from '@/i18n/t';

/** Celular baixo, com a barra do navegador: a medida aparece só no botão de salvar */
const HIDDEN_ON_SHORT = '[@media(max-height:700px)]:hidden';

type Option = 'pass' | 'leave' | 'missing' | 'disqualify' | 'other' | 'clear';
type Question = 'options' | 'people' | 'doubt' | 'disqualify' | null;

interface AttemptLauncherProps {
  title: string;
  place: MarkPlace;
  calculation: NonNullable<ReturnType<typeof getCalculation<CampoModelo>>>;
  marks: Marks;
  /** Quem é chamado agora, na ordem. No grupo, a final fica para depois de todos eles. */
  entries: MarkEntry[];
  isGroup: boolean;
  /** Onde fica guardado, no aparelho, quem faz a final */
  finalKey: string;
  /** Onde fica guardada, nesta aba, a medida pela metade */
  draftKey: string;
  byPerson: boolean;
  next?: NextStep;
  onClose: () => void;
}

/** Escolha de quem faz a final, guardada no aparelho até a prova acabar */
const readFinalists = (key: string): string[] | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const writeFinalists = (key: string, ids: string[]) => {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* Só vai perguntar de novo se a página recarregar */ }
};

/** Uma pessoa por vez: chama, digita a medida e já aparece a próxima */
export function AttemptLauncher({ title, place, calculation, marks, entries, isGroup, finalKey, draftKey, byPerson, next: nextStep, onClose }: AttemptLauncherProps) {
  const { parts } = calculation;
  /** O que foi digitado e de quem é. Fechar sem querer ou recarregar não perde, e a medida nunca vai para outra pessoa. */
  const [draft, setDraft] = useSessionDraft<{ turn: string; digits: string } | null>(draftKey, null);
  const [chosen, setChosen] = useState<Turn | null>(() =>
    entries.flatMap(({ id }) => parts.map((part): Turn => ({ athleteId: id, part }))).find(turn => getTurnKey(turn) === draft?.turn) ?? null);
  const [postponed, setPostponed] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question>(null);
  /** Maior do que a maior medida possível: o aviso fica até a próxima tecla */
  const [isTooFar, setIsTooFar] = useState(false);
  const [savedFinalists, setSavedFinalists] = useState(() => readFinalists(finalKey));

  const finals = parts.filter(({ metadados }) => metadados?.final);
  // Quem já tem marca da final está nela, mesmo que tenha sido lançada em outro aparelho
  const started = entries.filter(({ values }) => finals.some(({ chave_campo: key }) => values[key])).map(({ id }) => id);
  const finalists = savedFinalists ? [...new Set([...savedFinalists, ...started])] : null;

  const order = {
    calculation: isGroup ? { ...calculation, parts: parts.filter(part => !finals.includes(part)) } : calculation,
    byPerson, postponed, finalists,
  };
  const next = getNextTurn({ ...order, entries });
  const nextRef = useRef(next);
  const shown = chosen ?? nextRef.current;
  const digits = draft && shown && shown !== 'final' && draft.turn === getTurnKey(shown) ? draft.digits : '';
  // Com a medida pela metade ou uma pergunta aberta, a marca de outro juiz não troca a pessoa
  const isBusy = digits !== '' || question !== null;
  // Sem um toque do juiz, quem foi chamado fica na tela: quem chega no meio da rodada é o próximo
  const waiting = nextRef.current;
  const isWaiting = !!waiting && waiting !== 'final' && !postponed.includes(getTurnKey(waiting))
    && entries.some(({ id, values }) => id === waiting.athleteId && !values[SITUATION_KEY] && !values[waiting.part.chave_campo]);
  if (!isBusy && !isWaiting) nextRef.current = next;
  usePauseRefresh(isBusy);
  const turn = chosen ?? nextRef.current;
  const entry = turn && turn !== 'final' ? marks.entries.find(({ id }) => id === turn.athleteId) : undefined;

  const goTo = (target: Turn | null) => { nextRef.current = null; setChosen(target); setDraft(null); setIsTooFar(false); };
  const save = (changes: ScoreChanges, text: string, isTyped = false) => {
    if (!entry || !marks.save(entry.person.name, text, [{ athleteId: entry.id, changes }], isTyped)) return;
    setQuestion(null);
    goTo(null);
  };
  const undo = () => { marks.undo(); goTo(null); };

  if (!turn || turn === 'final' || !entry) {
    return (
      <LauncherShell
        title={title}
        description={turn === 'final' ? t('Escolha de quem continua') : t('Todas as tentativas foram lançadas')}
        // Tela nova só na escolha: um toque duplo em Salvar começaria a final sem o juiz ver quem está nela
        screen={turn === 'final' ? 'final' : nextStep ? 'fim' : 'tentativas'}
        onClose={onClose}
      >
        {turn === 'final' ? (
          <FinalistPicker
            people={entries
              .flatMap(({ id, person, values }) => {
                const best = getBest(calculation, values);
                return best ? [{ id, name: person.name, detail: best.text, value: best.value }] : [];
              })
              .sort((a, b) => b.value - a.value)}
            suggested={started.length > 0 ? started : suggestFinalists(entries, calculation)}
            onPick={ids => { writeFinalists(finalKey, ids); setSavedFinalists(ids); }}
          />
        ) : (
          <>
            <Finished next={nextStep} onClose={onClose} />
            {!nextStep && savedFinalists && finals.length > 0 && (
              <Button variant="ghost" className="-mt-4 w-full" onClick={() => setSavedFinalists(null)}>{t('Mudar quem faz a final')}</Button>
            )}
          </>
        )}
        {marks.last && <LastSaved {...marks.last} onUndo={undo} />}
      </LauncherShell>
    );
  }

  const { part } = turn;
  const key = part.chave_campo;
  const meters = digitsToMeters(digits);
  const max = part.metadados?.max ?? 100;
  const marked = entry.values[key];
  const { [key]: _current, ...otherMarks } = entry.values;
  const others = listMarks(otherMarks, parts);
  const doubt = getDoubt(meters, otherMarks, parts);
  const called = part.metadados?.final && finalists ? entries.filter(({ id }) => finalists.includes(id)) : entries;
  const doneCount = called.filter(({ values }) => values[key] || values[SITUATION_KEY]).length;
  const hasMarks = parts.some(({ chave_campo }) => entry.values[chave_campo]);
  /** Quem vem depois desta pessoa, para ela já se preparar */
  const following = chosen ? next : getNextTurn({ ...order, entries: entries.map(item => item === entry ? { ...item, values: { ...item.values, [key]: PASS } } : item) });
  const after = following && following !== 'final' && following.athleteId !== entry.id ? entries.find(({ id }) => id === following.athleteId) : undefined;
  const isDrawn = place !== 'bar' && place !== 'pole';

  const type = (value: string) => { setDraft(value ? { turn: getTurnKey(turn), digits: value } : null); setIsTooFar(false); };
  const saveMeasure = (isTyped?: boolean) => save({ [key]: { value: meters, text: formatMeters(meters) }, [SITUATION_KEY]: null }, formatMeters(meters), isTyped);
  const checkMeasure = (isTyped?: boolean) => {
    if (!digits) return;
    if (meters > max) setIsTooFar(true);
    else if (doubt) setQuestion('doubt');
    else saveMeasure(isTyped);
  };
  const saveFoul = (isTyped?: boolean) => save({ [key]: FOUL, [SITUATION_KEY]: null }, t('queimou'), isTyped);
  const savePass = (isTyped?: boolean) => save({ [key]: PASS }, t('passou a vez'), isTyped);
  const saveMissing = (isTyped?: boolean) => save({ [SITUATION_KEY]: { value: 0, text: MISSED } }, t('não compareceu'), isTyped);

  const options: Choice<Option>[] = [
    ...(marked ? [{ value: 'clear' as const, label: t('Apagar esta marca'), hint: formatSaved(part, marked.text) }] : []),
    { value: 'other', label: t('Escolher outra pessoa') },
    { value: 'pass', label: t('Passou a vez'), hint: t('Só nesta tentativa') },
    ...(hasMarks
      ? [{ value: 'leave' as const, label: t('Não vai fazer mais'), hint: t('As marcas que já tem continuam valendo') }]
      : [{ value: 'missing' as const, label: tSaved(MISSED), hint: t('Sai da lista de chamada') }]),
    { value: 'disqualify', label: t('Desclassificar'), hint: t('Fica sem resultado') },
  ];
  const listPeople = (list: MarkEntry[]) =>
    list.map(item => ({ id: item.id, label: getPersonLabel(item), hint: describeMarks(parts, item.values), number: item.person.number }));
  const pickPerson = (id: string) => {
    const { values } = marks.entries.find(current => current.id === id)!;
    // A final só abre para quem está nela
    const open = parts.find(({ chave_campo, metadados }) => !values[chave_campo] && (!metadados?.final || finalists?.includes(id)));
    goTo({ athleteId: id, part: open ?? parts[0] });
    setQuestion(null);
  };
  const pickOption = (option: Option) => {
    if (option === 'other') setQuestion('people');
    else if (option === 'disqualify') setQuestion('disqualify');
    else if (option === 'pass') savePass();
    else if (option === 'clear') save({ [key]: null }, t('marca apagada'));
    else if (option === 'missing') saveMissing();
    else {
      // Parou antes da final: uma marca lá diria que a final já começou
      const open = parts.filter(({ chave_campo, metadados }) => !entry.values[chave_campo] && (!metadados?.final || part.metadados?.final));
      save(Object.fromEntries(open.map(({ chave_campo }) => [chave_campo, PASS])), t('não vai fazer mais'));
    }
  };

  return (
    // De uma pessoa para outra é a mesma tela: digitar já para a próxima não espera, e quem segura o toque duplo é `save`
    <LauncherShell
      title={title}
      description={<TurnLine text={t`${tSaved(part.rotulo_campo)}, ${Math.min(doneCount + (marked ? 0 : 1), called.length)} de ${called.length}`} after={after} />}
      screen="tentativas"
      size="columns"
      onClose={onClose}
    >
      <SheetColumns
        slot={isTooFar ? (
          // No lugar da última marca: em outro, empurraria o teclado
          <p role="alert" className="flex min-h-12 items-center rounded-lg bg-red-50 px-3 text-sm font-medium leading-tight text-red-700">
            {t`${formatMeters(meters)} passa do maior valor possível, que é ${formatMeters(max)}. Confira.`}
          </p>
        ) : (
          <SavedSlot
            last={marks.last}
            hint={isDrawn && getScale(place, []) >= 40 ? t('Digite só os números: 1, 5, 3 e 2 viram 15,32\u00A0m.') : t('Digite só os números: 4, 3 e 2 viram 4,32\u00A0m.')}
            onUndo={undo}
          />
        )}
        people={listPeople(called)}
        currentId={entry.id}
        onPick={pickPerson}
        isPaused={question !== null}
      >
        <PersonHeader entry={entry} />

        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(parts.length, 6)}, minmax(0, 1fr))` }}>
          {parts.map((current, index) => {
            const saved = entry.values[current.chave_campo];
            const isCurrent = current === part;
            return (
              <button
                key={current.chave_campo}
                type="button"
                aria-pressed={isCurrent}
                aria-label={t`${tSaved(current.rotulo_campo)}: ${saved ? formatSaved(current, saved.text) : bit`sem marca`}`}
                onClick={() => goTo({ athleteId: entry.id, part: current })}
                className={cn('min-h-12 rounded-lg border-2 px-0.5 py-1 leading-tight', isCurrent ? 'border-primary bg-primary/10' : 'border-input bg-white')}
              >
                <span className="block text-xs">{tAs('tentativa')`${index + 1}ª`}</span>
                <span className={cn('block whitespace-nowrap font-semibold', parts.length > 5 && 'max-sm:text-sm')}>{saved ? saved.text.replace(/\s*m$/, '') : isCurrent ? t('agora') : '...'}</span>
              </button>
            );
          })}
        </div>

        {/* Só a sobra da tela: o teclado fica sempre no mesmo lugar */}
        <div className="mb-auto max-h-36 min-h-0 flex-1 basis-[108px]">
          {isDrawn && (
            <MarksStrip
              place={place}
              typed={meters}
              others={others}
              best={Math.max(0, ...others, ...marks.entries.filter(({ id }) => id !== entry.id).flatMap(({ values }) => listMarks(values, parts)))}
              max={max}
            />
          )}
        </div>
        <p className={cn('text-center text-4xl font-bold tabular-nums', HIDDEN_ON_SHORT, !digits && 'text-gray-500')} aria-live="polite">{formatMeters(meters)}</p>
        <MeasureKeypad digits={digits} onChange={type} onEnter={() => checkMeasure(true)} isPaused={question !== null} />

        <div className="grid grid-cols-3 gap-2">
          <Button type="button" variant="outline" className="h-14 border-2 border-red-700 text-base font-bold text-red-700 hover:bg-red-50 hover:text-red-700" onClick={() => saveFoul()}>
            {t('Queimou')}
          </Button>
          <Button type="button" className="col-span-2 h-14 text-xl font-bold tabular-nums" disabled={!digits} onClick={() => checkMeasure()}>
            {digits ? t`Salvar ${formatMeters(meters)}` : t('Digite a medida')}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {chosen ? (
            <Button type="button" variant="ghost" onClick={() => goTo(null)}>{t('Voltar à ordem')}</Button>
          ) : byPerson ? (
            <Button type="button" variant="ghost" onClick={() => setQuestion('people')}>{t('Outra pessoa')}</Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => { setPostponed(current => [...current.filter(item => item !== getTurnKey(turn)), getTurnKey(turn)]); goTo(null); }}>
              {t('Chamar depois')}
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>{t('Mais opções')}</Button>
        </div>
        <KeyHints
          isPaused={question !== null}
          hints={[
            { keys: ['Enter'], label: t('salva') },
            { keys: ['X'], label: t('queimou'), onPress: () => saveFoul(true) },
            { keys: ['-'], label: t('passou a vez'), onPress: () => savePass(true) },
            ...(hasMarks ? [] : [{ keys: ['F'], label: t('faltou'), onPress: () => saveMissing(true) }]),
          ]}
        />
      </SheetColumns>

      {(question === 'options' || question === 'people') && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">{question === 'people' ? t('De quem é a vez?') : entry.person.name}</DialogTitle>
              <DialogDescription>{question === 'people' ? t('Toque na pessoa.') : tSaved(part.rotulo_campo)}</DialogDescription>
            </DialogHeader>
            {question === 'options' ? (
              <ChoiceList label={t('Opções')} choices={options} value={null} onPick={pickOption} />
            ) : (
              <PersonPicker people={listPeople(marks.entries)} onPick={pickPerson} />
            )}
          </DialogContent>
        </Dialog>
      )}
      {question === 'doubt' && (
        <ConfirmDialog
          title={t`É ${formatMeters(meters)} mesmo?`}
          description={doubt}
          confirmLabel={t('Está certo, salvar')}
          cancelLabel={t('Corrigir')}
          onConfirm={() => saveMeasure()}
          onClose={() => setQuestion(null)}
        >
          {isDrawn && (
            <MarksVenue
              place={place}
              label={t`${formatMeters(meters)}${others.length > 0 ? bit`, e a melhor marca até agora em ${formatMeters(others[0])}` : bit``}`}
              marks={[{ number: parts.indexOf(part) + 1, meters }, ...parts.flatMap((other, index) => other !== part && listMarks(otherMarks, [other])[0] === others[0] ? [{ number: index + 1, meters: others[0] }] : []).slice(0, 1)]}
              scale={others.length > 0 ? undefined : getScale(place, [])}
              focus={parts.indexOf(part) + 1}
              tag={formatMeters(meters)}
              isWoman={entry.person.isWoman}
              color={marks.entries.indexOf(entry)}
            />
          )}
        </ConfirmDialog>
      )}
      {question === 'disqualify' && (
        <ConfirmDialog
          title={t('Desclassificar?')}
          description={<>{rich`${<strong>{entry.person.name}</strong>} fica sem resultado e sai da lista de chamada. Dá para desfazer.`}</>}
          confirmLabel={t('Desclassificar')}
          destructive
          onConfirm={() => save({ [SITUATION_KEY]: { value: 0, text: DISQUALIFIED } }, t('desclassificado'))}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherShell>
  );
}

const describeMarks = (parts: CampoModelo[], values: Score['values']) => {
  if (values[SITUATION_KEY]) return values[SITUATION_KEY].text;
  return parts.filter(({ chave_campo: key }) => values[key]).map(part => formatSaved(part, values[part.chave_campo].text)).join(', ');
};
