import { useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { applyChanges, type Score, type ScoreChanges } from '@/lib/api/scores';
import {
  digitsToMeters, formatMeters, getBest, getDoubt, getNextTurn, getTurnKey, mergeJudges, suggestFinalists, type Turn,
} from '@/lib/attempts';
import { formatSaved, FOUL, type getCalculation, isConfirmed, PASS, SITUATION_KEY } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { FinalistPicker } from './FinalistPicker';
import { LastSaved } from './LastSaved';
import { latestByJudge } from './latestByJudge';
import { DOUBLE_TAP_MS, LauncherShell } from './LauncherShell';
import { MeasureKeypad } from './MeasureKeypad';
import { PersonPicker } from './PersonPicker';
import { QueueNotice } from './QueueNotice';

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
  // Com a medida pela metade ou uma pergunta aberta, a marca de outro juiz não troca a pessoa
  const isBusy = digits !== '' || question !== null;
  const nextRef = useRef(next);
  if (!isBusy) nextRef.current = next;
  usePauseRefresh(isBusy);
  const turn = chosen ?? nextRef.current;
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
      <LauncherShell
        title={modalityName}
        description={turn === 'final' ? 'Escolha de quem continua' : 'Todas as tentativas foram lançadas'}
        // Tela nova só na escolha: um toque duplo em Salvar começaria a final sem o juiz ver quem está nela
        screen={turn === 'final' ? 'final' : 'tentativas'}
        onClose={onClose}
      >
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
      </LauncherShell>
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
    // De uma pessoa para outra é a mesma tela: digitar já para a próxima não espera, e quem segura o toque duplo é `save`
    <LauncherShell title={modalityName} description={`${part.rotulo_campo}: ${doneCount} de ${people.length} já fizeram`} screen="tentativas" onClose={onClose}>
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
              <span className="block font-semibold">{saved ? saved.text.replace(/\s*m$/, '') : isCurrent ? 'agora' : '...'}</span>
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
    </LauncherShell>
  );
}

const describeMarks = (parts: CampoModelo[], values: Score['values']) => {
  if (values[SITUATION_KEY]) return values[SITUATION_KEY].text;
  const marks = parts.filter(({ chave_campo: key }) => values[key]).map(part => formatSaved(part, values[part.chave_campo].text));
  return marks.length > 0 ? marks.join(', ') : 'Nenhuma marca ainda';
};
