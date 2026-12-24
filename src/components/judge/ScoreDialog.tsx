import { type FormEvent, useId, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { Score } from '@/lib/api/scores';
import { isOdd } from '@/lib/race';
import {
  calculateResult, type FieldValue, FINAL_HEAT, formatSaved, getCalculation, getFieldFormat, isConfirmed, isMissingComma, parseField, parseTime,
  SITUATION_KEY, SITUATIONS,
} from '@/lib/scoring';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import type { CampoModelo } from '@/types/dynamicScoring';
import { getTypedFields, isSameDraft, type ScoreDraft, toDraft } from './scoreDraft';
import { ScoreFieldInput } from './ScoreFieldInput';
import { type SheetTarget, toSheetMarks } from './sheetMarks';
import { useQueueAction } from './useQueueAction';
import { rich, t, tSaved } from '@/i18n/t';

/** O que fazer com o campo que ficou sem valor */
const CALCULATION_HINTS = {
  maior: t('Em metros. X é queimou, traço é passou a vez. Quem não fez fica em branco.'),
  soma: t('Dá para salvar agora e completar as outras depois.'),
  media: null,
};

const MAX_TIME = 3 * 60 * 60 * 1000;

/** Um tempo possível, mas estranho. Minutos no lugar dos segundos é o erro mais fácil de cometer. */
function getTimeDoubt(field: CampoModelo, text: string, time: number, peers: Score['values'][]): string | null {
  const others = peers
    .flatMap(values => values[field.chave_campo] ?? [])
    .map(({ text: saved }) => ({ ms: parseTime(saved) ?? 0, text: formatSaved(field, saved) }))
    .filter(({ ms }) => ms > 0)
    .sort((a, b) => a.ms - b.ms);
  if (isOdd(time, others.map(({ ms }) => ms))) {
    return others.length === 1 ? t`O outro tempo desta prova é ${others[0].text}.` : t`Os outros tempos desta prova vão de ${others[0].text} a ${others.at(-1)!.text}.`;
  }
  if (/^\d+:$/.test(text)) return t('Você digitou só os minutos, sem os segundos.');
  return time > MAX_TIME ? t('Passa de 3 horas.') : null;
}

interface ScoreDialogProps {
  /** "Nº 101, Ana Clara Ribeiro" */
  title: string;
  /** De quem é a nota, nos avisos */
  name: string;
  /** Bateria ou modalidade */
  context: string;
  members?: string[];
  fields: CampoModelo[];
  score?: Score;
  /** As notas deste juiz: uma, ou a de cada atleta da equipe */
  own: Score[];
  /** O que o juiz precisa saber antes de escrever: a nota de outro juiz, de outra bateria */
  hints: string[];
  warning?: string;
  /** As notas das outras pessoas da prova, para estranhar um tempo muito diferente */
  peers: Score['values'][];
  target: SheetTarget;
  /** O que ficou escrito sem salvar da outra vez */
  unsaved: ScoreDraft | null;
  /** Nulo: não sobrou nada por salvar */
  onDraft: (draft: ScoreDraft | null) => void;
  onClose: () => void;
}

export function ScoreDialog({ title, name, context, members, fields, score, own, hints, warning, peers, target, unsaved, onDraft, onClose }: ScoreDialogProps) {
  // Na lista de quem está sem nota, a nota de outro juiz mudaria a tela com a ficha aberta
  usePauseRefresh();
  const notesId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const queue = useScoreQueue();
  const { isSending, run } = useQueueAction();
  const calculation = getCalculation(fields);
  const typedFields = getTypedFields(fields);
  /** A final mora na linha da bateria, que tem uma observação só: escrever aqui apagaria a de lá */
  const hasNotes = target.target.heat !== FINAL_HEAT || score?.prefix === '';
  /** Nulo: nada digitado ainda, a ficha mostra a nota gravada */
  const [typed, setTyped] = useState(unsaved);
  /** A nota de quando o juiz começou a digitar. O que chegar depois ele não viu, e não pode ser trocado sem perguntar. */
  const [base, setBase] = useState(unsaved ? { score, own } : null);
  const shown = base ?? { score, own };
  const savedDraft = toDraft(fields, shown.score);
  const draft = typed ?? savedDraft;
  const { texts, notes, situation } = draft;
  /** Os de quando a ficha abriu: o que chegasse depois empurraria o Salvar embaixo do dedo */
  const [firstHints] = useState(hints);
  const [showsNotes, setShowsNotes] = useState(!!notes);
  const [showErrors, setShowErrors] = useState(false);
  const [question, setQuestion] = useState<'delete' | 'leave' | 'doubt' | null>(null);

  const change = (changes: Partial<ScoreDraft>) => {
    const next = { ...draft, ...changes };
    if (!base) setBase(shown);
    setTyped(next);
    onDraft(next);
  };
  const isDirty = !isSameDraft(fields, draft, savedDraft);
  const hasResult = situation === null;

  const parsed = typedFields.map(field => ({ field, text: texts[field.chave_campo] ?? '', result: parseField(field, texts[field.chave_campo] ?? '') }));
  const typedValues = Object.fromEntries(parsed.map(({ field, result }) => [field.chave_campo, 'value' in result ? result.value : null]));
  const calculated = calculation && calculateResult(calculation, typedValues);
  const isEmpty = parsed.every(({ result }) => 'value' in result && result.value === null);
  /** Quem corre mais de um minuto começa pelos minutos. No resto, digitar os segundos ali vira hora. */
  const startsWithMinutes = (field: CampoModelo) => peers.some(values => (parseTime(values[field.chave_campo]?.text ?? '') ?? 0) >= 60000);

  const doubts = !hasResult ? [] : parsed.flatMap(({ field, text, result }) => {
    if (!('value' in result) || !result.value) return [];
    const saved = formatSaved(field, result.value.text);
    if (isMissingComma(field, text)) return [{ title: t('Confira a medida'), saved, reason: t('Você digitou sem vírgula.') }];
    const reason = getFieldFormat(field) === 'tempo' && getTimeDoubt(field, text, result.value.value, peers);
    return reason ? [{ title: t`É ${saved} mesmo?`, saved, reason }] : [];
  });

  const leave = () => {
    // Enviando, já está guardado: um aviso diz como terminou
    if (isDirty && !isSending) setQuestion('leave');
    else { if (!isSending) onDraft(null); onClose(); }
  };

  const send = () => {
    const values: Record<string, FieldValue | null> = { [SITUATION_KEY]: situation ? { value: 0, text: situation } : null };
    Object.entries(typedValues).forEach(([key, value]) => { values[key] = situation ? null : value; });
    void run({
      store: () => queue.add(toSheetMarks(target, fields, shown.own, values, hasNotes ? notes.trim() : shown.score?.notes ?? '')),
      sentText: t`Nota de ${name} salva`,
      storedText: t`Nota de ${name} guardada neste celular`,
      refusedText: t('A nota ainda não foi enviada'),
      onStored: () => onDraft(null),
      onDone: onClose,
    });
  };
  const remove = () => {
    void run({
      store: () => queue.remove(shown.own, { modalityId: target.modalityId, modelId: target.modelId, fields: calculation ? [calculation.result, ...calculation.parts] : [] }),
      sentText: t`Nota de ${name} apagada`,
      storedText: t`Nota de ${name} apagada neste celular`,
      refusedText: t('A nota ainda não foi apagada'),
      onStored: () => onDraft(null),
      onDone: onClose,
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (hasResult ? isEmpty || parsed.some(({ result }) => 'error' in result) : !situation) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    if (doubts.length > 0) setQuestion('doubt');
    else send();
  };

  const textButton = 'px-2 text-base text-primary underline underline-offset-4';
  return (
    <>
      <Dialog open inHistory onOpenChange={open => { if (!open) leave(); }}>
        {/* No celular fica no alto: com o teclado aberto, o Salvar continua à vista */}
        <DialogContent
          className="flex max-w-lg flex-col gap-0 overflow-hidden p-0 max-sm:top-[max(0.5rem,env(safe-area-inset-top))] max-sm:max-h-[calc(100%-1rem)] max-sm:w-[calc(100%-1rem)] max-sm:translate-y-0 max-sm:data-[state=open]:slide-in-from-top-4"
          onOpenAutoFocus={event => {
            const first = formRef.current?.querySelector<HTMLElement>('[data-start]');
            if (!first) return;
            event.preventDefault();
            first.focus();
          }}
        >
          <div className="space-y-1 border-b px-4 py-3 pr-14 sm:px-6">
            <DialogTitle className="break-words text-xl leading-tight">{title}</DialogTitle>
            <DialogDescription className="break-words">{context}</DialogDescription>
          </div>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
              {members && <p className="break-words text-sm text-muted-foreground">{members.join(', ')}</p>}
              {firstHints.map(hint => <p key={hint} className="text-sm font-medium">{hint}</p>)}
              {warning && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>}
              {score && isConfirmed(score.values) && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  {t('Este resultado já foi conferido. Se você salvar de novo, ele volta a aparecer para o atleta como não conferido.')}
                </p>
              )}

              {hasResult ? (
                <>
                  {calculation && CALCULATION_HINTS[calculation.type] && <p className="text-sm">{CALCULATION_HINTS[calculation.type]}</p>}
                  <div className={calculation?.type === 'soma' ? 'grid grid-cols-2 items-start gap-x-3 gap-y-4' : 'space-y-4'}>
                    {parsed.map(({ field, text, result }, index) => (
                      <ScoreFieldInput
                        key={field.id}
                        field={field}
                        isPart={field.metadados?.parte}
                        isFirst={index === 0}
                        startsWithMinutes={startsWithMinutes(field)}
                        value={text}
                        onChange={next => change({ texts: { ...texts, [field.chave_campo]: next } })}
                        error={showErrors && 'error' in result ? result.error : null}
                        preview={'value' in result && result.value ? formatSaved(field, result.value.text) : undefined}
                      />
                    ))}
                  </div>
                  {calculation && (
                    <p role="status" className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-primary/10 px-4 py-3">
                      <span>{tSaved(calculation.result.rotulo_campo)}</span>
                      <strong className="text-2xl">{calculated?.text ?? '-'}</strong>
                    </p>
                  )}
                  {showErrors && isEmpty && <p role="alert" data-form-error className="text-sm text-red-700">{t('Preencha pelo menos um campo.')}</p>}
                </>
              ) : (
                <div className="space-y-3">
                  <p className="font-semibold">{t('Por que não teve resultado?')}</p>
                  <ChoiceList
                    isSelection
                    label={t('Por que não teve resultado')}
                    choices={[...new Set([...SITUATIONS, ...(situation ? [situation] : [])])].map(value => ({ value, label: tSaved(value) }))}
                    value={situation}
                    onPick={value => change({ situation: value })}
                  />
                  {showErrors && !situation && <p role="alert" data-form-error className="text-sm text-red-700">{t('Escolha o motivo.')}</p>}
                </div>
              )}

              {hasNotes && showsNotes && (
                <div className="space-y-2">
                  <Label htmlFor={notesId}>{t('Observação')}</Label>
                  <Textarea id={notesId} autoFocus={!notes} className="text-base" rows={2} value={notes} onChange={event => change({ notes: event.target.value })} />
                </div>
              )}
              <div className="-mx-2 flex flex-wrap gap-x-2">
                <Button type="button" variant="ghost" className={textButton} onClick={() => { setShowErrors(false); change({ situation: hasResult ? '' : null }); }}>
                  {hasResult ? t('Não teve resultado') : t('Teve resultado')}
                </Button>
                {hasNotes && !showsNotes && (
                  <Button type="button" variant="ghost" className={textButton} onClick={() => setShowsNotes(true)}>{t('Escrever observação')}</Button>
                )}
                {score && (
                  <Button type="button" variant="ghost" className="px-2 text-base text-red-700 hover:bg-red-50 hover:text-red-700" disabled={isSending} onClick={() => setQuestion('delete')}>
                    <Trash2 aria-hidden className="mr-2 h-4 w-4" />
                    {t('Apagar esta nota')}
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 border-t bg-card px-4 py-3 sm:px-6">
              <Button type="button" variant="outline" className="h-12 text-base" onClick={leave}>{t('Voltar')}</Button>
              <Button type="submit" className="h-12 text-base" disabled={isSending}>
                {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('Salvar nota')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {question === 'delete' && (
        <ConfirmDialog
          title={t('Apagar esta nota?')}
          description={<>{rich`${context}: a nota que você deu para ${<strong>{name}</strong>} será apagada. Não dá para desfazer.`}</>}
          confirmLabel={t('Apagar nota')}
          destructive
          isSaving={isSending}
          onConfirm={remove}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'doubt' && doubts.length > 0 && (
        <ConfirmDialog
          title={doubts[0].title}
          description={<>{rich`${[...new Set(doubts.map(({ reason }) => reason))].join(' ')} Vai ficar ${<strong>{doubts.map(({ saved }) => saved).join(', ')}</strong>}. Está certo?`}</>}
          confirmLabel={t('Está certo, salvar')}
          cancelLabel={t('Corrigir')}
          onConfirm={() => { setQuestion(null); send(); }}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'leave' && (
        <ConfirmDialog
          title={t('Sair sem salvar?')}
          description={t('O que você digitou será perdido.')}
          confirmLabel={t('Sair sem salvar')}
          cancelLabel={t('Continuar a nota')}
          destructive
          onConfirm={() => { onDraft(null); onClose(); }}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
}
