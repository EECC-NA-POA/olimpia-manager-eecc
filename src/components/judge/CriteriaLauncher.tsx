import { type CSSProperties, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { JudgesTable } from '@/components/venue/JudgesTable';
import { StageScene, StageSign } from '@/components/venue/StageScene';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { ScoreChanges } from '@/lib/api/scores';
import { calculateResult, DISQUALIFIED, type FieldValue, isConfirmed, MISSED, SITUATION_KEY } from '@/lib/scoring';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { describeSituation, formatMark, getCriteria, getKeypadMarks, getMarks, getPanelSize, getWaitingIds, KEY_COLUMNS, OWN_SHEET, toSheetChanges } from '@/lib/votes';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type CriteriaEntry, describeEntry, getSheetTotal, isSheetDone, toCast } from './criteriaEntries';
import { CriteriaPicker } from './CriteriaPicker';
import { LastSaved } from './LastSaved';
import { LauncherShell } from './LauncherShell';
import { MarkKeypad } from './MarkKeypad';
import { OtherMarkDialog } from './OtherMarkDialog';
import { QueueNotice } from './QueueNotice';

type Option = 'person' | 'mark' | 'missing' | 'disqualify' | 'clear';
type Question = 'options' | 'people' | 'mark' | 'disqualify' | null;
type Marks = Record<string, FieldValue>;
/** Folha e pessoa → as notas tocadas que ainda não foram enviadas */
type Drafts = Record<string, Marks>;

const getDraftsKey = (judgeId: string, modalityId: number) => `notas-pela-metade:${judgeId}:${modalityId}`;
const readDrafts = (key: string): Drafts => {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; }
};
const writeDrafts = (key: string, drafts: Drafts) => {
  try {
    if (Object.keys(drafts).length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(drafts));
  } catch { /* Só se perde se a página recarregar no meio de uma pessoa */ }
};
const getDraftId = (sheet: number, personId: string) => `${sheet}:${personId}`;
const parseDraftId = (draftId: string) => ({ sheet: Number(draftId[0]), personId: draftId.slice(2) });

interface CriteriaLauncherProps {
  judgeId: string;
  modality: EventModality;
  modelId: number;
  modelFields: CampoModelo[];
  place: CriteriaVenue | null;
  /** Na ordem da apresentação */
  entries: CriteriaEntry[];
  getColor: (team: string) => number;
  isPaper: boolean;
  /** Quem o jurado tocou na lista, para corrigir */
  personId?: string;
  onClose: () => void;
}

/** Uma pessoa por vez, na ordem: um toque por critério, e a próxima já entra no palco */
export function CriteriaLauncher({ judgeId, modality, modelId, modelFields, place, entries, getColor, isPaper, personId, onClose }: CriteriaLauncherProps) {
  const queue = useScoreQueue();
  const calculation = getCriteria(modelFields)!;
  const { result, parts } = calculation;
  const panel = getPanelSize(modelFields) ?? 1;
  const isWork = isWorkVenue(place);
  const rows = Math.max(...parts.map(part => Math.ceil(getKeypadMarks(part)!.length / KEY_COLUMNS)));

  const draftsKey = getDraftsKey(judgeId, modality.id);
  const [drafts, setDrafts] = useState(() => readDrafts(draftsKey));
  // Recarregou no meio de uma pessoa: volta para ela, na mesma folha
  const [started] = useState(() => Object.keys(drafts).map(parseDraftId).filter(draft => isPaper || draft.sheet === OWN_SHEET).at(-1));
  const [sheet, setSheet] = useState(!isPaper || panel < 2 ? OWN_SHEET : started?.sheet ?? null);
  const [chosenId, setChosenId] = useState<string | null>(personId ?? started?.personId ?? null);
  /** O critério que o jurado escolheu. Nulo: o primeiro que falta. */
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [postponed, setPostponed] = useState<string[]>([]);
  const [last, setLast] = useState<{ id: string; sheet: number; text: string; undo?: ScoreChanges } | null>(null);
  const [question, setQuestion] = useState<Question>(null);

  const saveDraft = (id: string, marks: Marks | null) => {
    const { [id]: _old, ...others } = drafts;
    const next = marks ? { ...others, [id]: marks } : others;
    writeDrafts(draftsKey, next);
    setDrafts(next);
  };

  /** Nota trocada e ainda não enviada volta para a fila: ninguém fica achando que corrigiu */
  const turns = entries.map(entry => ({ id: entry.entrant.id, isDone: sheet !== null && isSheetDone(entry, sheet, modelFields) && !drafts[getDraftId(sheet, entry.entrant.id)] }));
  const waitingIds = sheet === null ? [] : getWaitingIds(turns, postponed);
  const nextRef = useRef<string | undefined>(waitingIds[0]);
  const shownId = chosenId ?? nextRef.current;
  const isBusy = question !== null || (sheet !== null && !!shownId && !!drafts[getDraftId(sheet, shownId)]);
  // Com a nota pela metade ou uma pergunta aberta, a pessoa não troca
  if (!isBusy) nextRef.current = waitingIds[0];
  usePauseRefresh(isBusy);

  const title = getModalityLabel(modality);
  const lastEntry = last && entries.find(({ entrant }) => entrant.id === last.id);
  const goTo = (id: string | null) => { setChosenId(id); setChosenKey(null); setQuestion(null); };
  const addToQueue = ({ entrant, athleteIds }: CriteriaEntry, changes: ScoreChanges) => queue.add(athleteIds.map(athleteId => ({
    modalityId: modality.id, modelId, fields: [result, ...parts], athleteId, teamId: entrant.members ? Number(entrant.id) : null, changes,
  })));
  const lastSaved = last && lastEntry && (
    <LastSaved
      name={lastEntry.name}
      text={last.text}
      {...(last.undo
        ? { onUndo: () => { addToQueue(lastEntry, last.undo!); setLast(null); goTo(last.id); setSheet(last.sheet); } }
        : { onFix: () => { goTo(last.id); setSheet(last.sheet); } })}
    />
  );

  if (sheet === null) {
    const seats = Array.from({ length: panel }, (_, index) => ({
      mark: `${entries.filter(entry => isSheetDone(entry, index + 1, modelFields)).length} de ${entries.length}`,
      onPick: () => setSheet(index + 1),
    }));
    return (
      <LauncherShell title={title} description="Passar do papel" screen="folha" onClose={onClose}>
        <p className="mt-2 font-display text-[28px] font-bold leading-8">De quem é esta folha?</p>
        <JudgesTable isBig label="Jurados" seats={seats} className="rounded-2xl" />
        <p>Se a folha é sua, toque em Jurado 1. Quem já deu as notas no celular não precisa passar a folha.</p>
      </LauncherShell>
    );
  }

  const isOwn = sheet === OWN_SHEET;
  const doneCount = turns.filter(({ isDone }) => isDone).length;
  const description = `${isOwn ? '' : `Folha do Jurado ${sheet}, `}${doneCount} de ${entries.length} avaliados`;
  const entry = entries.find(({ entrant }) => entrant.id === (chosenId ?? nextRef.current));

  if (!entry) {
    return (
      <LauncherShell title={title} description={description} screen={`${sheet}:fim`} onClose={onClose}>
        <div className="my-auto space-y-4 py-6 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
          <p className="font-display text-[28px] font-bold leading-8">{isOwn ? 'Você avaliou todos' : `A folha do Jurado ${sheet} acabou`}</p>
          <p>Agora volte para a lista e confira as notas. Até lá, o atleta vê a nota com o aviso de que ela pode mudar.</p>
          <QueueNotice className="text-left" />
          {isPaper && panel > 1 && <Button size="lg" className="h-14 w-full text-base" onClick={() => setSheet(null)}>Passar a folha de outro jurado</Button>}
          <Button size="lg" variant={isPaper && panel > 1 ? 'outline' : 'default'} className="h-14 w-full text-base" onClick={onClose}>Voltar para conferir</Button>
        </div>
        {lastSaved}
      </LauncherShell>
    );
  }

  const { id } = entry.entrant;
  const draftId = getDraftId(sheet, id);
  const marks: Marks = { ...getMarks(entry.values, sheet, parts), ...drafts[draftId] };
  const missing = parts.filter(({ chave_campo: key }) => !marks[key]);
  const criterion = parts.find(({ chave_campo: key }) => key === chosenKey) ?? missing[0];
  const following = waitingIds.filter(waitingId => waitingId !== id).map(waitingId => entries.find(({ entrant }) => entrant.id === waitingId)!);
  const reason = entry.situation ?? (isOwn ? entry.values[SITUATION_KEY]?.text : undefined);
  const hasSaved = isOwn ? Object.keys(getMarks(entry.values, sheet, parts)).length > 0 || !!entry.values[SITUATION_KEY] : !!getSheetTotal(entry.values, sheet, modelFields);

  const pick = (value: number) => {
    const next = { ...marks, [criterion.chave_campo]: { value, text: formatMark(value) } };
    const index = parts.indexOf(criterion);
    saveDraft(draftId, next);
    setChosenKey([...parts.slice(index + 1), ...parts.slice(0, index)].find(({ chave_campo: key }) => !next[key])?.chave_campo ?? null);
    setQuestion(null);
  };
  const postpone = () => {
    setPostponed([...postponed.filter(current => current !== id), id]);
    // As notas já tocadas ficam guardadas, mas não seguram a pessoa na tela
    nextRef.current = undefined;
    goTo(null);
  };
  const save = (changes: ScoreChanges, text: string, undo?: ScoreChanges) => {
    addToQueue(entry, changes);
    saveDraft(draftId, null);
    setLast({ id, sheet, text, undo });
    goTo(null);
  };
  const getUndo = (changes: ScoreChanges): ScoreChanges => Object.fromEntries(Object.keys(changes).map(key => [key, entry.values[key] ?? null]));
  const total = calculateResult(calculation, marks);
  const sendMarks = () => save({ ...toSheetChanges(marks, sheet), ...(isOwn && { [SITUATION_KEY]: null }) }, total!.text);
  const saveSituation = (text: string) => {
    const changes = { ...Object.fromEntries(parts.map(({ chave_campo: key }) => [key, null])), [SITUATION_KEY]: { value: 0, text } };
    save(changes, describeSituation(text, isWork).toLowerCase(), getUndo(changes));
  };
  const clear = () => {
    const changes = { ...toSheetChanges(Object.fromEntries(parts.map(({ chave_campo: key }) => [key, null])), sheet), ...(isOwn && { [SITUATION_KEY]: null }) };
    save(changes, 'nota apagada', getUndo(changes));
  };

  const hint = !drafts[draftId] && hasSaved && entry.athleteIds.length > 1 && !isSheetDone(entry, sheet, modelFields) ? 'Entrou gente nova na equipe. Envie de novo.'
    : isConfirmed(entry.values) ? 'Já conferida. Se mudar, confira de novo.'
    : 'Para mudar, toque em um critério.';

  const other = isWork ? 'Outro trabalho' : entry.entrant.members ? 'Outra equipe' : 'Outra pessoa';
  const usesOrder = !isPaper && !isWork;
  const options: Choice<Option>[] = [
    ...(usesOrder ? [{ value: 'person' as const, label: `Escolher ${other.toLowerCase()}` }] : []),
    ...(criterion ? [{ value: 'mark' as const, label: 'Digitar outra nota', hint: 'Como 8,7' }] : []),
    ...(isOwn ? [
      { value: 'missing' as const, label: describeSituation(MISSED, isWork), hint: 'Os outros jurados não precisam dar nota' },
      { value: 'disqualify' as const, label: 'Desclassificar', hint: 'Fica sem nota' },
    ] : []),
    ...(hasSaved ? [{ value: 'clear' as const, label: isOwn ? 'Apagar a minha nota' : `Apagar a nota do Jurado ${sheet}` }] : []),
  ];
  const pickOption = (option: Option) => {
    if (option === 'person') setQuestion('people');
    else if (option === 'missing') saveSituation(MISSED);
    else if (option === 'clear') clear();
    else setQuestion(option);
  };

  return (
    <LauncherShell title={title} description={description} screen={`${draftId}:${criterion ? 'notas' : 'enviar'}`} onClose={onClose}>
      {lastSaved || <p className="flex min-h-12 items-center rounded-lg bg-primary/10 px-3 text-sm">Toque na nota de cada critério. No fim, confira e envie.</p>}
      <QueueNotice onlyProblems />

      <button type="button" className="stage-now" onClick={() => setQuestion('people')}>
        <StageScene key={id} place={place} cast={toCast(entry, getColor)} queue={following.slice(0, 2).map(person => toCast(person, getColor)[0])} hasDone={doneCount > 0} />
        <StageSign place={place} number={entry.number} name={entry.name} next={reason ? `${describeSituation(reason, isWork)}. Se der nota, volta a valer.` : following[0] ? `Depois: ${describeEntry(following[0])}` : 'Falta só esta'} />
        <span className="sr-only">Trocar</span>
      </button>
      <p role="status" className="sr-only">Agora: {describeEntry(entry)}</p>

      <div role="group" aria-label="Notas por critério" className="marks">
        {parts.map(part => {
          const { chave_campo: key, rotulo_campo: label } = part;
          const isCurrent = part === criterion;
          return (
            <button key={key} type="button" lang="pt-BR" aria-pressed={isCurrent} aria-label={`${label}: ${marks[key]?.text ?? 'falta a nota'}`} className={cn(isCurrent ? 'is-current' : !marks[key] && 'is-empty')} onClick={() => setChosenKey(key)}>
              <strong>{marks[key]?.text}</strong>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className={cn('mark-area', rows < 3 && 'is-short')} style={{ '--rows': rows } as CSSProperties}>
        {criterion ? (
          <>
            <p className="mark-title" aria-live="polite">
              <strong>{criterion.rotulo_campo}</strong>
              {(criterion.metadados?.peso ?? 1) > 1 && <span>vale o dobro</span>}
            </p>
            <MarkKeypad criterion={criterion} value={marks[criterion.chave_campo]?.value} onPick={pick} isInstant={missing.length === 0} />
          </>
        ) : (
          <div className="grid gap-1 text-center">
            <p>{isOwn ? 'Sua nota' : `Nota do Jurado ${sheet}`}</p>
            <p className="font-display text-[56px] font-bold leading-none tabular-nums text-olimpics-green-deep" aria-live="polite">{total!.text}</p>
            <p className="mb-2 text-sm">{hint}</p>
            <Button className="h-14 text-xl font-bold" onClick={sendMarks}>Enviar nota</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {usesOrder && chosenId ? (
          <Button type="button" variant="ghost" onClick={drafts[draftId] ? postpone : () => goTo(null)}>Voltar à ordem</Button>
        ) : usesOrder ? (
          <Button type="button" variant="ghost" disabled={following.length === 0} onClick={postpone}>Chamar depois</Button>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setQuestion('people')}>{other}</Button>
        )}
        <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>Mais opções</Button>
      </div>

      {(question === 'options' || question === 'people') && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">{question === 'options' ? entry.name : isWork ? 'Qual trabalho está com você?' : isPaper ? 'De quem é a nota?' : 'Quem está no palco agora?'}</DialogTitle>
              <DialogDescription>{question === 'options' ? criterion?.rotulo_campo ?? 'Todos os critérios têm nota' : isWork ? 'Toque no número dele.' : 'Quem está sem nota aparece primeiro.'}</DialogDescription>
            </DialogHeader>
            {question === 'options'
              ? <ChoiceList label="Opções" choices={options} value={null} onPick={pickOption} />
              : <CriteriaPicker entries={entries} sheet={sheet} modelFields={modelFields} isWork={isWork} onPick={goTo} />}
          </DialogContent>
        </Dialog>
      )}
      {question === 'mark' && criterion && <OtherMarkDialog criterion={criterion} onPick={pick} onClose={() => setQuestion(null)} />}
      {question === 'disqualify' && (
        <ConfirmDialog
          title="Desclassificar?"
          description={<><strong>{entry.name}</strong> fica sem nota, mesmo com a nota dos outros jurados. Dá para desfazer.</>}
          confirmLabel="Desclassificar"
          destructive
          onConfirm={() => saveSituation(DISQUALIFIED)}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherShell>
  );
}
