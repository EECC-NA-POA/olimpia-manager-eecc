import { type FormEvent, useId, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useBackButton } from '@/hooks/useBackButton';
import { useDeleteScore, useSaveScore } from '@/hooks/useScoring';
import type { SaveScoreParams, Score } from '@/lib/api/scores';
import { calculateResult, type FieldValue, FINAL_HEAT, formatSaved, getCalculation, isConfirmed, isMissingComma, parseField, SITUATION_KEY, SITUATIONS, toInputText } from '@/lib/scoring';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ScoreFieldInput } from './ScoreFieldInput';

/** O seletor não aceita opção com valor vazio */
const HAS_RESULT = 'teve';

/** O que fazer com o campo que ficou sem valor */
const CALCULATION_HINTS = {
  maior: 'Em metros. X é queimou, traço é passou a vez. Quem não fez fica em branco.',
  soma: 'Dá para salvar agora e completar as outras depois.',
  media: null,
};

interface ScoreDialogProps {
  /** De quem é a nota, como a pessoa lê */
  name: string;
  detail: string;
  fields: CampoModelo[];
  score?: Score;
  target: Omit<SaveScoreParams, 'values' | 'notes'>;
  onClose: () => void;
}

export function ScoreDialog({ name, detail, fields, score, target, onClose }: ScoreDialogProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  /** Dois toques muito rápidos chegam antes de o botão travar, e seriam duas notas */
  const isSending = useRef(false);
  const save = useSaveScore(name);
  const remove = useDeleteScore(name);
  const calculation = getCalculation(fields);
  /** A final mora na linha da bateria, que tem uma observação só: escrever aqui apagaria a de lá */
  const hasNotes = target.target.heat !== FINAL_HEAT || score?.prefix === '';
  const typedFields = calculation ? fields.filter(field => field !== calculation.result) : fields;
  const [initial] = useState(() => ({
    texts: Object.fromEntries(typedFields.map(field => {
      const saved = score?.values[field.chave_campo];
      return [field.chave_campo, saved ? toInputText(field, saved.text) : ''];
    })),
    notes: score?.notes ?? '',
    situation: score?.values[SITUATION_KEY]?.text ?? '',
  }));
  const [texts, setTexts] = useState<Record<string, string>>(initial.texts);
  const [notes, setNotes] = useState(initial.notes);
  /** Preenchida, vale no lugar do resultado */
  const [situation, setSituation] = useState(initial.situation);
  const [showErrors, setShowErrors] = useState(false);
  const [question, setQuestion] = useState<'delete' | 'leave' | 'comma' | null>(null);

  const parsed = typedFields.map(field => ({ field, result: parseField(field, texts[field.chave_campo]) }));
  const isDirty = notes !== initial.notes || situation !== initial.situation || typedFields.some(({ chave_campo: key }) => texts[key] !== initial.texts[key]);
  const typedValues = Object.fromEntries(parsed.map(({ field, result }) => [field.chave_campo, 'value' in result ? result.value : null]));
  const calculated = calculation && calculateResult(calculation, typedValues);
  const isEmpty = parsed.every(({ result }) => 'value' in result && result.value === null);

  const asksToLeave = isDirty || save.isPending;
  const handleClose = () => {
    if (asksToLeave) setQuestion('leave');
    else onClose();
  };
  // Sem isto, o voltar do celular fecharia a ficha e a nota digitada sumiria sem aviso
  useBackButton(asksToLeave ? 1 : 0, handleClose);

  const missingComma = situation ? [] : parsed.filter(({ field, result }) =>
    'value' in result && isMissingComma(field, texts[field.chave_campo])
  );

  const send = () => {
    if (isSending.current) return;
    const values: Record<string, FieldValue | null> = { [SITUATION_KEY]: situation ? { value: 0, text: situation } : null };
    Object.entries(typedValues).forEach(([key, value]) => { values[key] = situation ? null : value; });
    if (calculation) values[calculation.result.chave_campo] = situation ? null : calculated;
    isSending.current = true;
    save.mutate({ ...target, values, notes: notes.trim() }, { onSuccess: onClose, onSettled: () => { isSending.current = false; } });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!situation && (isEmpty || parsed.some(({ result }) => 'error' in result))) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    if (missingComma.length > 0) setQuestion('comma');
    else send();
  };

  return (
    <>
      <Dialog open inHistory onOpenChange={open => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">{name}</DialogTitle>
            <DialogDescription>{detail}</DialogDescription>
          </DialogHeader>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
            {score && isConfirmed(score.values) && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Este resultado já foi conferido. Se você salvar de novo, ele volta a aparecer para o atleta como não conferido.
              </p>
            )}
            {!situation && calculation && CALCULATION_HINTS[calculation.type] && <p className="text-sm">{CALCULATION_HINTS[calculation.type]}</p>}
            {!situation && (
              <div className={calculation && calculation.type !== 'media' ? 'grid grid-cols-2 items-start gap-x-3 gap-y-4' : 'space-y-5'}>
                {parsed.map(({ field, result }) => (
                  <ScoreFieldInput
                    key={field.id}
                    field={field}
                    isPart={field.metadados?.parte}
                    value={texts[field.chave_campo]}
                    onChange={text => setTexts(current => ({ ...current, [field.chave_campo]: text }))}
                    error={showErrors && 'error' in result ? result.error : null}
                    preview={'value' in result && result.value ? formatSaved(field, result.value.text) : undefined}
                  />
                ))}
              </div>
            )}
            {!situation && calculation && (
              <p role="status" className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-primary/10 px-4 py-3">
                <span>{calculation.result.rotulo_campo}</span>
                <strong className="text-2xl">{calculated?.text ?? '-'}</strong>
              </p>
            )}
            {showErrors && isEmpty && !situation && <p role="alert" data-form-error className="text-sm text-red-700">Preencha pelo menos um campo.</p>}

            <div className="space-y-2">
              <Label htmlFor={`${id}-situation`}>Não teve resultado? Escolha o motivo</Label>
              <Select value={situation || HAS_RESULT} onValueChange={value => setSituation(value === HAS_RESULT ? '' : value)}>
                <SelectTrigger id={`${id}-situation`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={HAS_RESULT}>Teve resultado</SelectItem>
                  {[...new Set([...SITUATIONS, ...(initial.situation ? [initial.situation] : [])])].map(option => (
                    <SelectItem key={option} value={option}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {hasNotes && (
              <div className="space-y-2">
                <Label htmlFor={`${id}-notes`}>Observação (opcional)</Label>
                <Textarea id={`${id}-notes`} className="text-base" rows={2} value={notes} onChange={event => setNotes(event.target.value)} />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>Voltar</Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar nota
              </Button>
            </DialogFooter>
            {score && (
              <Button
                type="button"
                variant="ghost"
                className="w-full text-red-700 hover:bg-red-50 hover:text-red-700"
                disabled={save.isPending}
                onClick={() => setQuestion('delete')}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Apagar esta nota
              </Button>
            )}
          </form>
        </DialogContent>
      </Dialog>

      {question === 'delete' && (
        <ConfirmDialog
          title="Apagar esta nota?"
          description={<>A nota que você deu para <strong>{name}</strong> ({detail}) será apagada. Não dá para desfazer.</>}
          confirmLabel="Apagar nota"
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(target, { onSuccess: onClose, onError: () => setQuestion(null) })}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'comma' && (
        <ConfirmDialog
          title="Confira a medida"
          description={<>Você digitou sem vírgula. Vai ficar <strong>{missingComma.map(({ result }) => 'value' in result && result.value?.text).join(', ')}</strong>. Está certo?</>}
          confirmLabel="Está certo, salvar"
          cancelLabel="Corrigir"
          onConfirm={() => { setQuestion(null); send(); }}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'leave' && (
        <ConfirmDialog
          title={save.isPending ? 'Sair enquanto a nota é enviada?' : 'Sair sem salvar?'}
          description={save.isPending
            ? 'O envio continua, e um aviso diz se deu certo. Se a internet cair, vai ser preciso digitar de novo.'
            : 'O que você digitou será perdido.'}
          confirmLabel={save.isPending ? 'Sair' : 'Sair sem salvar'}
          cancelLabel="Continuar a nota"
          destructive={!save.isPending}
          onConfirm={onClose}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
}
