import { type CSSProperties, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { JudgesTable } from '@/components/venue/JudgesTable';
import { StageScene, StageSign } from '@/components/venue/StageScene';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { ScoreChanges } from '@/lib/api/scores';
import { calculateResult, DISQUALIFIED, isConfirmed, MISSED, SITUATION_KEY } from '@/lib/scoring';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { describeSituation, formatMark, getCriteria, getExampleMark, getKeypadMarks, getMarks, getPanelSize, getWaitingIds, KEY_COLUMNS, OWN_SHEET, toSheetChanges } from '@/lib/votes';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type CriteriaEntry, describeEntry, getSheetTotal, isSheetDone, toCast } from './criteriaEntries';
import { CriteriaPicker } from './CriteriaPicker';
import { LastSaved } from './LastSaved';
import { LauncherShell } from './LauncherShell';
import { MarkKeypad } from './MarkKeypad';
import { OtherMarkDialog } from './OtherMarkDialog';
import { QueueNotice } from './QueueNotice';
import { SavedSlot } from './SavedSlot';
import { type CriteriaDrafts, getDraftId, type SheetDraft } from './useCriteriaDrafts';
import { bit, rich, t, tSaved } from '@/i18n/t';

type Option = 'person' | 'mark' | 'missing' | 'disqualify' | 'clear' | 'sheet';
type Question = 'options' | 'people' | 'mark' | 'disqualify' | null;

interface CriteriaLauncherProps {
  modality: EventModality;
  modelId: number;
  modelFields: CampoModelo[];
  place: CriteriaVenue | null;
  /** Na ordem da apresentação */
  entries: CriteriaEntry[];
  getColor: (team: string) => number;
  isPaper: boolean;
  drafts: CriteriaDrafts;
  /** Quem o jurado tocou na lista, para corrigir */
  personId?: string;
  onClose: () => void;
}

/** Uma pessoa por vez, na ordem: um toque por critério, e a próxima já entra no palco */
export function CriteriaLauncher({ modality, modelId, modelFields, place, entries, getColor, isPaper, drafts: { drafts, started, saveDraft }, personId, onClose }: CriteriaLauncherProps) {
  const queue = useScoreQueue();
  const calculation = getCriteria(modelFields)!;
  const { result, parts } = calculation;
  const panel = getPanelSize(modelFields) ?? 1;
  const isWork = isWorkVenue(place);
  const rows = Math.max(...parts.map(part => Math.ceil(getKeypadMarks(part)!.length / KEY_COLUMNS)));

  const findEntry = (id?: string | null) => entries.find(({ entrant }) => entrant.id === id);
  // Recarregou no meio de uma pessoa: volta para ela, na mesma folha. Quem desistiu depois fica de fora.
  const [lastDraft] = useState(() => started.filter(draft => draft.sheet <= (isPaper ? panel : OWN_SHEET) && findEntry(draft.personId)).at(-1));
  const [sheet, setSheet] = useState(!isPaper || panel < 2 ? OWN_SHEET : lastDraft?.sheet ?? null);
  const [chosenId, setChosenId] = useState<string | null>(personId ?? lastDraft?.personId ?? null);
  /** O critério que o jurado escolheu. Nulo: o primeiro que falta. */
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [postponed, setPostponed] = useState<string[]>([]);
  const [last, setLast] = useState<{ id: string; sheet: number; text: string; undo?: ScoreChanges } | null>(null);
  const [question, setQuestion] = useState<Question>(null);

  /** Nota trocada e ainda não enviada volta para a fila: ninguém fica achando que corrigiu */
  const turns = entries.map(entry => ({ id: entry.entrant.id, isDone: sheet !== null && isSheetDone(entry, sheet, modelFields) && !drafts[getDraftId(sheet, entry.entrant.id)] }));
  const waitingIds = sheet === null ? [] : getWaitingIds(turns, postponed);
  const nextRef = useRef<string | undefined>(waitingIds[0]);
  // Quem saiu da lista no meio dá lugar a quem está na vez
  const getShown = () => findEntry(chosenId) ?? findEntry(nextRef.current) ?? findEntry(waitingIds[0]);
  const shownId = getShown()?.entrant.id;
  const isBusy = question !== null || (sheet !== null && !!shownId && !!drafts[getDraftId(sheet, shownId)]);
  // Com a nota pela metade ou uma pergunta aberta, a pessoa não troca
  if (!isBusy) nextRef.current = waitingIds[0];
  usePauseRefresh(isBusy);

  const title = getModalityLabel(modality);
  const goTo = (id: string | null) => { setChosenId(id); setChosenKey(null); setQuestion(null); };
  const hasSheets = isPaper && panel > 1;
  const changeSheet = () => { goTo(null); setSheet(null); };
  useBackButton(hasSheets && sheet !== null ? 1 : 0, changeSheet);
  const addToQueue = ({ entrant, athleteIds }: CriteriaEntry, changes: ScoreChanges) => queue.add(athleteIds.map(athleteId => ({
    modalityId: modality.id, modelId, fields: [result, ...parts], athleteId, teamId: entrant.members ? Number(entrant.id) : null, changes,
  })));
  const lastEntry = findEntry(last?.id);
  const lastSaved = last && lastEntry ? { name: lastEntry.name, text: last.text } : null;
  const reopen = () => { goTo(last!.id); setSheet(last!.sheet); };
  const lastAction = last?.undo ? { onUndo: () => { addToQueue(lastEntry!, last.undo!); setLast(null); reopen(); } } : { onFix: reopen };

  if (sheet === null) {
    const seats = Array.from({ length: panel }, (_, index) => ({
      mark: t`${entries.filter(entry => isSheetDone(entry, index + 1, modelFields)).length} de ${entries.length}`,
      onPick: () => setSheet(index + 1),
    }));
    return (
      <LauncherShell title={title} description={t('Passar do papel')} screen="folha" onClose={onClose}>
        <p className="mt-2 font-display text-[28px] font-bold leading-8">{t('De quem é esta folha?')}</p>
        <JudgesTable isBig label={t('Jurados')} seats={seats} className="rounded-2xl" />
        <p>{t('Se a folha é sua, toque em Jurado 1. Quem já deu as notas no celular não precisa passar a folha.')}</p>
      </LauncherShell>
    );
  }

  const isOwn = sheet === OWN_SHEET;
  const doneCount = turns.filter(({ isDone }) => isDone).length;
  const description = t`${isOwn ? bit`` : bit`Folha do Jurado ${sheet}, `}${doneCount} de ${entries.length} avaliados`;
  const entry = getShown();

  if (!entry) {
    return (
      <LauncherShell title={title} description={description} screen={`${sheet}:fim`} onClose={onClose}>
        <div className="my-auto space-y-4 py-6 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
          <p className="font-display text-[28px] font-bold leading-8">{isOwn ? t('Você avaliou todos') : t`A folha do Jurado ${sheet} acabou`}</p>
          <p>{t('Agora volte para a lista e confira as notas. Até lá, o atleta vê a nota com o aviso de que ela pode mudar.')}</p>
          <QueueNotice className="text-left" />
          {hasSheets && <Button size="lg" className="h-14 w-full text-base" onClick={changeSheet}>{t('Passar a folha de outro jurado')}</Button>}
          <Button size="lg" variant={hasSheets ? 'outline' : 'default'} className="h-14 w-full text-base" onClick={onClose}>{t('Voltar para conferir')}</Button>
        </div>
        {lastSaved && <LastSaved {...lastSaved} {...lastAction} />}
      </LauncherShell>
    );
  }

  const { id } = entry.entrant;
  const draftId = getDraftId(sheet, id);
  const marks: SheetDraft = { ...getMarks(entry.values, sheet, parts), ...drafts[draftId] };
  const missing = parts.filter(({ chave_campo: key }) => !marks[key]);
  const criterion = parts.find(({ chave_campo: key }) => key === chosenKey) ?? missing[0];
  const following = waitingIds.filter(waitingId => waitingId !== id).map(waitingId => findEntry(waitingId)!);
  const reason = entry.situation ?? (isOwn ? entry.values[SITUATION_KEY]?.text : undefined);
  /** A falta cai com a primeira nota. A desclassificação, só quem deu pode desfazer. */
  const canRevive = reason !== DISQUALIFIED || (isOwn && entry.values[SITUATION_KEY]?.text === DISQUALIFIED);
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
    save(changes, t('nota apagada'), getUndo(changes));
  };

  const hint = !drafts[draftId] && hasSaved && entry.athleteIds.length > 1 && !isSheetDone(entry, sheet, modelFields) ? t('Entrou gente nova na equipe. Envie de novo.')
    : hasSaved && isConfirmed(entry.values) ? t('Já conferida. Se mudar, confira de novo.')
    : t('Para mudar, toque em um critério.');

  const other = isWork ? t('Outro trabalho') : entry.entrant.members ? t('Outra equipe') : t('Outra pessoa');
  const usesOrder = !isPaper && !isWork;
  const options: Choice<Option>[] = [
    ...(usesOrder ? [{ value: 'person' as const, label: t`Escolher ${other.toLowerCase()}` }] : []),
    ...(criterion ? [{ value: 'mark' as const, label: t('Digitar outra nota'), hint: t`Como ${getExampleMark(criterion)}` }] : []),
    ...(isOwn ? [
      { value: 'missing' as const, label: describeSituation(MISSED, isWork), hint: t('Os outros jurados não precisam dar nota') },
      { value: 'disqualify' as const, label: t('Desclassificar'), hint: t('Fica sem nota') },
    ] : []),
    ...(hasSheets ? [{ value: 'sheet' as const, label: t('Passar a folha de outro jurado') }] : []),
    ...(hasSaved ? [{ value: 'clear' as const, label: isOwn ? t('Apagar a minha nota') : t`Apagar a nota do Jurado ${sheet}` }] : []),
  ];
  const pickOption = (option: Option) => {
    if (option === 'person') setQuestion('people');
    else if (option === 'missing') saveSituation(MISSED);
    else if (option === 'clear') clear();
    else if (option === 'sheet') changeSheet();
    else setQuestion(option);
  };

  return (
    <LauncherShell title={title} description={description} screen={`${draftId}:${criterion ? 'notas' : 'enviar'}`} onClose={onClose}>
      <SavedSlot
        last={lastSaved}
        hint={<>{rich`Toque na nota de cada critério, confira e envie.${<span className="hidden [@media(hover:hover)]:inline">{bit` No teclado, digite a nota e aperte Enter.`}</span>}`}</>}
        {...lastAction}
      />

      <button type="button" className={`stage-now is-${place ?? 'stage'}`} onClick={() => setQuestion('people')}>
        <StageScene key={id} place={place} cast={toCast(entry, getColor)} queue={following.slice(0, 2).map(person => toCast(person, getColor)[0])} hasDone={doneCount > 0} />
        <StageSign place={place} number={entry.number} name={entry.name} next={reason ? t`${describeSituation(reason, isWork)}${canRevive ? bit`. Se der nota, volta a valer.` : bit` por outro jurado.`}` : following[0] ? t`Depois: ${describeEntry(following[0])}` : waitingIds.includes(id) ? t('Falta só esta') : t('Você já deu esta nota')} />
        <span className="sr-only">{t('Trocar')}</span>
      </button>
      <p role="status" className="sr-only">{t`Agora: ${describeEntry(entry)}`}</p>

      <div role="group" aria-label={t('Notas por critério')} className="marks">
        {parts.map(part => {
          const { chave_campo: key } = part;
          const label = tSaved(part.rotulo_campo);
          const isCurrent = part === criterion;
          return (
            <button key={key} type="button" lang="pt-BR" aria-pressed={isCurrent} aria-label={t`${label}: ${marks[key]?.text ?? bit`falta a nota`}`} className={cn(isCurrent ? 'is-current' : !marks[key] && 'is-empty')} onClick={() => setChosenKey(key)}>
              <strong>{marks[key]?.text}</strong>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className={cn('mark-area', rows < 3 && 'is-short')} style={{ '--rows': rows } as CSSProperties}>
        {criterion ? (
          <MarkKeypad
            turn={`${draftId}:${criterion.chave_campo}`}
            criterion={criterion}
            value={marks[criterion.chave_campo]?.value}
            onPick={pick}
            isInstant={missing.length === 0}
            isPaused={question !== null}
          />
        ) : (
          <div className="grid gap-1 text-center">
            <p>{isOwn ? t('Sua nota') : t`Nota do Jurado ${sheet}`}</p>
            <p className="font-display text-[56px] font-bold leading-none tabular-nums text-olimpics-green-deep" aria-live="polite">{total!.text}</p>
            <p className="mb-2 text-sm">{hint}</p>
            <Button autoFocus className="h-14 text-xl font-bold" onClick={sendMarks}>{t('Enviar nota')}</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {usesOrder && chosenId && id !== waitingIds[0] ? (
          <Button type="button" variant="ghost" onClick={drafts[draftId] ? postpone : () => goTo(null)}>{t('Voltar à ordem')}</Button>
        ) : usesOrder ? (
          <Button type="button" variant="ghost" disabled={following.length === 0} onClick={postpone}>{t('Chamar depois')}</Button>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setQuestion('people')}>{other}</Button>
        )}
        <Button type="button" variant="ghost" onClick={() => setQuestion('options')}>{t('Mais opções')}</Button>
      </div>

      {(question === 'options' || question === 'people') && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words leading-tight">{question === 'options' ? entry.name : isWork ? t('Qual trabalho está com você?') : isPaper ? t('De quem é a nota?') : t('Quem está no palco agora?')}</DialogTitle>
              <DialogDescription>{question === 'options' ? (criterion && tSaved(criterion.rotulo_campo)) ?? t('Todos os critérios têm nota') : isWork ? t('Toque no número dele.') : t('Quem está sem nota aparece primeiro.')}</DialogDescription>
            </DialogHeader>
            {question === 'options'
              ? <ChoiceList label={t('Opções')} choices={options} value={null} onPick={pickOption} />
              : <CriteriaPicker entries={entries} sheet={sheet} modelFields={modelFields} isWork={isWork} drafts={drafts} onPick={goTo} />}
          </DialogContent>
        </Dialog>
      )}
      {question === 'mark' && criterion && <OtherMarkDialog criterion={criterion} onPick={pick} onClose={() => setQuestion(null)} />}
      {question === 'disqualify' && (
        <ConfirmDialog
          title={t('Desclassificar?')}
          description={<>{rich`${<strong>{entry.name}</strong>} fica sem nota, mesmo com a nota dos outros jurados. Dá para desfazer.`}</>}
          confirmLabel={t('Desclassificar')}
          destructive
          onConfirm={() => saveSituation(DISQUALIFIED)}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherShell>
  );
}
