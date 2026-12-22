import { type FormEvent, useId, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDeleteScore, useSaveScore } from '@/hooks/useScoring';
import type { SaveScoreParams, Score } from '@/lib/api/scores';
import { type FieldValue, parseField, toInputText } from '@/lib/scoring';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ScoreFieldInput } from './ScoreFieldInput';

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
  const [initial] = useState(() => ({
    texts: Object.fromEntries(fields.map(field => {
      const saved = score?.values[field.chave_campo];
      return [field.chave_campo, saved ? toInputText(field, saved.text) : ''];
    })),
    notes: score?.notes ?? '',
  }));
  const [texts, setTexts] = useState<Record<string, string>>(initial.texts);
  const [notes, setNotes] = useState(initial.notes);
  const [showErrors, setShowErrors] = useState(false);
  const [question, setQuestion] = useState<'delete' | 'leave' | null>(null);

  const parsed = fields.map(field => ({ field, result: parseField(field, texts[field.chave_campo]) }));
  const isDirty = notes !== initial.notes || fields.some(({ chave_campo: key }) => texts[key] !== initial.texts[key]);
  const isEmpty = parsed.every(({ result }) => 'value' in result && result.value === null);

  const handleClose = () => {
    if (save.isPending) return;
    if (isDirty) setQuestion('leave');
    else onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSending.current) return;
    const values: Record<string, FieldValue | null> = {};
    parsed.forEach(({ field, result }) => { if ('value' in result) values[field.chave_campo] = result.value; });
    if (isEmpty || Object.keys(values).length < fields.length) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    isSending.current = true;
    save.mutate({ ...target, values, notes: notes.trim() }, { onSuccess: onClose, onSettled: () => { isSending.current = false; } });
  };

  return (
    <>
      <Dialog open onOpenChange={open => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">{name}</DialogTitle>
            <DialogDescription>{detail}</DialogDescription>
          </DialogHeader>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
            {parsed.map(({ field, result }) => (
              <ScoreFieldInput
                key={field.id}
                field={field}
                value={texts[field.chave_campo]}
                onChange={text => setTexts(current => ({ ...current, [field.chave_campo]: text }))}
                error={showErrors && 'error' in result ? result.error : null}
                preview={'value' in result ? result.value?.text : undefined}
              />
            ))}
            {showErrors && isEmpty && <p role="alert" data-form-error className="text-sm text-red-700">Preencha pelo menos um campo.</p>}

            <div className="space-y-2">
              <Label htmlFor={`${id}-notes`}>Observação (opcional)</Label>
              <Textarea id={`${id}-notes`} className="text-base" rows={2} value={notes} onChange={event => setNotes(event.target.value)} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={handleClose}>Voltar</Button>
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
      {question === 'leave' && (
        <ConfirmDialog
          title="Sair sem salvar?"
          description="O que você digitou será perdido."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar a nota"
          destructive
          onConfirm={onClose}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
}
