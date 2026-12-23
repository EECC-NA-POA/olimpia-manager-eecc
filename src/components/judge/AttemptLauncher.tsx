import { useRef, useState } from 'react';
import { CheckCircle2, Undo2 } from 'lucide-react';
import { PersonChecklist } from '@/components/dashboard/components/PersonChecklist';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { applyChanges, type Score, type ScoreChanges } from '@/lib/api/scores';
import {
  digitsToMeters, formatMeters, getBest, getDoubt, getNextTurn, getTurnKey, mergeJudges, suggestFinalists, type Turn,
} from '@/lib/attempts';
import { formatSaved, FOUL, type getCalculation, isConfirmed, PASS, SITUATION_KEY } from '@/lib/scoring';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { latestByJudge } from './latestByJudge';
import { MeasureKeypad } from './MeasureKeypad';
import { QueueNotice } from './QueueNotice';

/** O segundo toque de um toque duplo cairia na pessoa seguinte */
const DOUBLE_TAP_MS = 500;
const FULL_SCREEN = 'max-sm:left-0 max-sm:top-0 max-sm:h-full max-sm:max-h-none max-sm:w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0';

/** Celular baixo, com a barra do navegador: a medida aparece só no botão de salvar */
const SHORT_SCREEN = {
  hidden: '[@media(max-height:700px)]:hidden',
  spacer: '[@media(max-height:700px)]:mt-auto [@media(max-height:700px)]:block',
};

type Option = 'pass' | 'leave' | 'missing' | 'disqualify' | 'other' | 'clear';
type Question = 'options' | 'people' | 'doubt' | 'disqualify' | null;

interface AttemptLauncherProps {
  judgeId: string;
  modalityId: number;
  modalityName: string;
  modelId: number;
  calculation: NonNullable<ReturnType<typeof getCalculation<CampoModelo>>>;
  athletes: NumberedAthlete[];
  scores: Score[];
  byPerson: boolean;
  onClose: () => void;
}

const byNumber = (a: NumberedAthlete, b: NumberedAthlete) =>
  Number(a.number || Infinity) - Number(b.number || Infinity) || a.name.localeCompare(b.name, 'pt-BR');

const getPersonLabel = ({ number, name }: NumberedAthlete) => number ? `Nº ${number}, ${name}` : name;

/** Escolha de quem faz a final, guardada no aparelho até a prova acabar */
const getFinalKey = (judgeId: string, modalityId: number) => `finalistas:${judgeId}:${modalityId}`;
const readFinalists = (key: string): string[] | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const writeFinalists = (key: string, ids: string[]) => {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* Só vai perguntar de novo se a página recarregar */ }
};

/** Uma pessoa por vez: chama, digita a medida e já aparece a próxima */
export function AttemptLauncher({ judgeId, modalityId, modalityName, modelId, calculation, athletes, scores, byPerson, onClose }: AttemptLauncherProps) {
  const queue = useScoreQueue();
  const [digits, setDigits] = useState('');
  const [chosen, setChosen] = useState<Turn | null>(null);
  const [postponed, setPostponed] = useState<string[]>([]);
  const [last, setLast] = useState<{ athleteId: string; text: string; undo: ScoreChanges } | null>(null);
  const [question, setQuestion] = useState<Question>(null);
  const [error, setError] = useState<string | null>(null);
  const finalKey = getFinalKey(judgeId, modalityId);
  const [savedFinalists, setSavedFinalists] = useState(() => readFinalists(finalKey));
  const savedAtRef = useRef(0);

  const { parts, result } = calculation;
  const people = [...athletes].sort(byNumber).map(athlete => {
    const { mine, others } = latestByJudge(scores.filter(score => score.athleteId === athlete.id), judgeId);
    const own = applyChanges(mine?.values ?? {}, queue.getChanges(modalityId, athlete.id));
    return { id: athlete.id, athlete, own, values: mergeJudges(others, own), isChecked: !!mine && isConfirmed(mine.values) };
  });
  // Quem já tem marca da final está nela, mesmo que tenha sido lançada em outro aparelho
  const finals = parts.filter(({ metadados }) => metadados?.final);
  const started = people.filter(({ values }) => finals.some(({ chave_campo: key }) => values[key])).map(({ id }) => id);
  const finalists = savedFinalists ? [...new Set([...savedFinalists, ...started])] : null;

  const next = getNextTurn({ entries: people, calculation, byPerson, postponed, finalists });
  const turn = chosen ?? next;
  const person = turn && turn !== 'final' ? people.find(({ id }) => id === turn.athleteId) : undefined;
  const getName = (id: string) => people.find(person => person.id === id)?.athlete.name ?? '';

  const goTo = (target: Turn | null) => { setChosen(target); setDigits(''); setError(null); };
  const save = (changes: ScoreChanges, text: string) => {
    if (!person || Date.now() - savedAtRef.current < DOUBLE_TAP_MS) return;
    savedAtRef.current = Date.now();
    queue.add([{ modalityId, modelId, fields: [result, ...parts], athleteId: person.id, teamId: null, changes }]);
    setLast({
      athleteId: person.id,
      text,
      undo: Object.fromEntries(Object.keys(changes).map(key => [key, person.own[key] ?? null])),
    });
    setQuestion(null);
    goTo(null);
  };

  if (!turn || turn === 'final' || !person) {
    return (
      <Shell title={modalityName} description={turn === 'final' ? 'Escolha de quem continua' : 'Todas as tentativas foram lançadas'} onClose={onClose}>
        {turn === 'final' ? (
          <FinalistPicker
            people={people
              .flatMap(({ id, athlete, values }) => {
                const best = getBest(calculation, values);
                return best ? [{ id, name: athlete.name, detail: best.text, value: best.value }] : [];
              })
              .sort((a, b) => b.value - a.value)}
            suggested={started.length > 0 ? started : suggestFinalists(people, calculation)}
            onPick={ids => { writeFinalists(finalKey, ids); setSavedFinalists(ids); }}
          />
        ) : (
          <div className="space-y-4 py-6 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
            <p className="text-xl font-bold">Todos já fizeram</p>
            <p>Agora volte para a lista e confira os resultados. Até lá, o atleta vê o resultado com o aviso de que ele pode mudar.</p>
            <QueueNotice className="text-left" />
            <Button size="lg" className="w-full text-base" onClick={onClose}>Voltar para conferir</Button>
            {savedFinalists && finals.length > 0 && (
              <Button variant="ghost" className="w-full" onClick={() => setSavedFinalists(null)}>Mudar quem faz a final</Button>
            )}
          </div>
        )}
        {last && <LastSaved name={getName(last.athleteId)} text={last.text} onUndo={undo} />}
      </Shell>
    );
  }

  const { part } = turn;
  const key = part.chave_campo;
  const meters = digitsToMeters(digits);
  const max = part.metadados?.max ?? 100;
  const marked = person.values[key];
  const { [key]: _current, ...otherMarks } = person.values;
  const doubt = getDoubt(meters, otherMarks, parts);
  const doneCount = people.filter(({ values }) => values[key] || values[SITUATION_KEY]).length;
  const hasMarks = parts.some(({ chave_campo }) => person.values[chave_campo]);

  function undo() {
    if (!last) return;
    queue.add([{ modalityId, modelId, fields: [result, ...parts], athleteId: last.athleteId, teamId: null, changes: last.undo }]);
    setLast(null);
    goTo(null);
  }
  const saveMeasure = () => save({ [key]: { value: meters, text: formatMeters(meters) }, [SITUATION_KEY]: null }, formatMeters(meters));
  const checkMeasure = () => {
    if (!digits) return;
    if (meters > max) setError(`${formatMeters(meters)} passa do maior valor possível, que é ${formatMeters(max)}. Confira.`);
    else if (doubt) setQuestion('doubt');
    else saveMeasure();
  };

  const options: Choice<Option>[] = [
    ...(marked ? [{ value: 'clear' as const, label: 'Apagar esta marca', hint: formatSaved(part, marked.text) }] : []),
    { value: 'other', label: 'Escolher outra pessoa' },
    { value: 'pass', label: 'Passou a vez', hint: 'Só nesta tentativa' },
    ...(hasMarks
      ? [{ value: 'leave' as const, label: 'Não vai fazer mais', hint: 'As marcas que já tem continuam valendo' }]
      : [{ value: 'missing' as const, label: 'Não compareceu', hint: 'Sai da lista de chamada' }]),
    { value: 'disqualify', label: 'Desclassificar', hint: 'Fica sem resultado' },
  ];
  const pickOption = (option: Option) => {
    if (option === 'other') setQuestion('people');
    else if (option === 'disqualify') setQuestion('disqualify');
    else if (option === 'pass') save({ [key]: PASS }, 'passou a vez');
    else if (option === 'clear') save({ [key]: null }, 'marca apagada');
    else if (option === 'missing') save({ [SITUATION_KEY]: { value: 0, text: 'Não compareceu' } }, 'não compareceu');
    else {
      const open = parts.filter(({ chave_campo }) => !person.values[chave_campo]);
      save(Object.fromEntries(open.map(({ chave_campo }) => [chave_campo, PASS])), 'não vai fazer mais');
    }
  };

  return (
    <Shell title={modalityName} description={`${part.rotulo_campo}: ${doneCount} de ${people.length} já fizeram`} onClose={onClose}>
      {last
        ? <LastSaved name={getName(last.athleteId)} text={last.text} onUndo={undo} />
        : <p className="flex min-h-12 items-center rounded-lg bg-primary/10 px-3 text-sm">Digite só os números: 4, 3 e 2 viram 4,32 m.</p>}
      <QueueNotice onlyProblems />

      <div aria-live="polite">
        <p className="text-sm">{person.athlete.number ? `Nº ${person.athlete.number}` : 'Sem número'}{person.athlete.branchName && `, ${person.athlete.branchName}`}</p>
        <p className="line-clamp-2 break-words text-2xl font-bold leading-tight [@media(max-height:600px)]:line-clamp-1 [@media(max-height:600px)]:text-xl">{person.athlete.name}</p>
      </div>
      {person.isChecked && <p className="text-sm text-amber-900">Já foi conferido. Se mudar, volta a aparecer como não conferido.</p>}
      {person.values[SITUATION_KEY] && (
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{person.values[SITUATION_KEY].text}. Se lançar uma medida, volta a valer.</p>
      )}

      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(parts.length, 6)}, minmax(0, 1fr))` }}>
        {parts.map((current, index) => {
          const saved = person.values[current.chave_campo];
          const isCurrent = current === part;
          return (
            <button
              key={current.chave_campo}
              type="button"
              aria-pressed={isCurrent}
              aria-label={`${current.rotulo_campo}: ${saved ? formatSaved(current, saved.text) : 'sem marca'}`}
              onClick={() => goTo({ athleteId: person.id, part: current })}
              className={cn('min-h-12 rounded-lg border-2 px-0.5 py-1 leading-tight', isCurrent ? 'border-primary bg-primary/10' : 'border-input bg-white')}
            >
              <span className="block text-xs">{index + 1}ª</span>
              <span className={cn('block whitespace-nowrap font-semibold', parts.length > 5 && 'max-sm:text-sm')}>{saved ? saved.text.replace(/\s*m$/, '') : isCurrent ? 'agora' : '...'}</span>
            </button>
          );
        })}
      </div>

      <p className={cn('mt-auto text-center text-4xl font-bold tabular-nums', SHORT_SCREEN.hidden, !digits && 'text-gray-500')} aria-live="polite">{formatMeters(meters)}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className={cn('hidden', SHORT_SCREEN.spacer)} />
      <MeasureKeypad digits={digits} onChange={value => { setDigits(value); setError(null); }} onEnter={checkMeasure} isPaused={question !== null} />

      <div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" className="h-14 border-2 border-red-700 text-base font-bold text-red-700 hover:bg-red-50 hover:text-red-700" onClick={() => save({ [key]: FOUL, [SITUATION_KEY]: null }, 'queimou')}>
          Queimou
        </Button>
        <Button type="button" className="col-span-2 h-14 text-xl font-bold tabular-nums" disabled={!digits} onClick={checkMeasure}>
          {digits ? `Salvar ${formatMeters(meters)}` : 'Digite a medida'}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {chosen ? (
          <Button type="button" variant="ghost" onClick={() => goTo(null)}>Voltar à ordem</Button>
        ) : byPerson ? (
          <Button type="button" variant="ghost" onClick={() => setQuestion('people')}>Outra pessoa</Button>
        ) : (
          <Button type="button" variant="ghost" onClick={() => { setPostponed(current => [...current.filter(item => item !== getTurnKey(turn)), getTurnKey(turn)]); goTo(null); }}>
            Chamar depois
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>Mais opções</Button>
      </div>

      {(question === 'options' || question === 'people') && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">{question === 'people' ? 'De quem é a vez?' : person.athlete.name}</DialogTitle>
              <DialogDescription>{question === 'people' ? 'Toque na pessoa.' : part.rotulo_campo}</DialogDescription>
            </DialogHeader>
            {question === 'options' ? (
              <ChoiceList label="Opções" choices={options} value={null} onPick={pickOption} />
            ) : (
              <PersonPicker
                people={people.map(({ athlete, values }) => ({ id: athlete.id, label: getPersonLabel(athlete), hint: describeMarks(parts, values), number: athlete.number }))}
                onPick={id => {
                  const { values } = people.find(current => current.id === id)!;
                  goTo({ athleteId: id, part: parts.find(({ chave_campo }) => !values[chave_campo]) ?? parts[0] });
                  setQuestion(null);
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
      {question === 'doubt' && (
        <ConfirmDialog
          title={`É ${formatMeters(meters)} mesmo?`}
          description={doubt}
          confirmLabel="Está certo, salvar"
          cancelLabel="Corrigir"
          onConfirm={saveMeasure}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'disqualify' && (
        <ConfirmDialog
          title="Desclassificar?"
          description={<><strong>{person.athlete.name}</strong> fica sem resultado e sai da lista de chamada. Dá para desfazer.</>}
          confirmLabel="Desclassificar"
          destructive
          onConfirm={() => save({ [SITUATION_KEY]: { value: 0, text: 'Desclassificado' } }, 'desclassificado')}
          onClose={() => setQuestion(null)}
        />
      )}
    </Shell>
  );
}

const describeMarks = (parts: CampoModelo[], values: Score['values']) => {
  if (values[SITUATION_KEY]) return values[SITUATION_KEY].text;
  const marks = parts.filter(({ chave_campo: key }) => values[key]).map(part => formatSaved(part, values[part.chave_campo].text));
  return marks.length > 0 ? marks.join(', ') : 'Nenhuma marca ainda';
};

interface ShellProps {
  title: string;
  description: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Tela inteira no celular, janela no computador */
const Shell = ({ title, description, onClose, children }: ShellProps) => (
  <Dialog open inHistory onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className={cn('flex max-h-full max-w-md flex-col gap-2 p-4 sm:p-6', FULL_SCREEN)} onInteractOutside={event => event.preventDefault()}>
      <div className="pr-10">
        <DialogTitle className="truncate text-base font-semibold [@media(max-height:600px)]:sr-only">{title}</DialogTitle>
        <DialogDescription className="text-sm text-gray-700">{description}</DialogDescription>
      </div>
      {children}
    </DialogContent>
  </Dialog>
);

/** Sempre da mesma altura: se o teclado mudasse de lugar, o juiz erraria a tecla */
function LastSaved({ name, text, onUndo }: { name: string; text: string; onUndo: () => void }) {
  const { waiting, refused, isOffline, isStored } = useScoreQueue();
  const status = waiting.length === 0 ? 'Enviado'
    : refused || !isStored ? 'Falta enviar'
    : isOffline ? 'Guardado, sem internet'
    : 'Enviando...';
  return (
    <div className="flex min-h-12 items-center justify-between gap-2 rounded-lg bg-primary/10 pl-3">
      <div role="status" className="min-w-0 text-sm leading-tight">
        <p className="flex gap-1"><span className="truncate">{name}:</span><strong className="shrink-0">{text}</strong></p>
        <p>{status}</p>
      </div>
      <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary underline" onClick={onUndo}>
        <Undo2 className="mr-1 h-4 w-4" />
        Desfazer
      </Button>
    </div>
  );
}

interface PickablePerson {
  id: string;
  label: string;
  hint: string;
  number?: string;
}

function PersonPicker({ people, onPick }: { people: PickablePerson[]; onPick: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const found = people.filter(({ label, number }) => number === search.trim() || matchesSearch(label, search));
  return (
    <div className="space-y-3">
      <SearchInput label="Buscar por nome ou número" value={search} onChange={setSearch} />
      {found.length === 0
        ? <p className="py-6 text-center text-muted-foreground">Ninguém encontrado.</p>
        : <ChoiceList label="Pessoas" choices={found.map(({ id, label, hint }) => ({ value: id, label, hint }))} value={null} onPick={onPick} />}
    </div>
  );
}

interface FinalistPickerProps {
  people: { id: string; name: string; detail: string }[];
  suggested: string[];
  onPick: (ids: string[]) => void;
}

function FinalistPicker({ people, suggested, onPick }: FinalistPickerProps) {
  const [selected, setSelected] = useState(suggested);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xl font-bold">Quem vai para a final?</p>
        <p className="text-sm">Já marcamos quem tem as melhores marcas, com desempate. Tire quem não vai continuar.</p>
      </div>
      <PersonChecklist
        people={people.map(({ id, name, detail }) => ({ id, name, badge: <span className="block font-semibold">{detail}</span> }))}
        selectedIds={selected}
        onChange={setSelected}
      />
      <div className="sticky -bottom-4 -mb-4 bg-background py-3 sm:-bottom-6">
        <Button size="lg" className="w-full text-base" onClick={() => onPick(selected)}>
          {selected.length > 0 ? `Começar a final com ${selected.length}` : 'Terminar sem final'}
        </Button>
      </div>
    </div>
  );
}
