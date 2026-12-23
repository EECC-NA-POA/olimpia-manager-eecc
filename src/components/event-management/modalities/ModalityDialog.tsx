import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AnswerRow, AnswerRows } from '@/components/ui/row-list';
import type { EventModality } from '@/hooks/useEventModalities';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { AnswerDialog } from '../AnswerDialog';
import { getSetupSearch } from '../scoring-rules/setupLink';
import { changeModality, deleteModality, refreshModalities } from './modalityApi';
import {
  describeVacancies, getModalityQuestion, MODALITY_QUESTIONS, type ModalityQuestionId, modalitySchema, type ModalityValues, toModalityValues,
} from './modalityQuestions';

const QUESTION_IDS = Object.keys(MODALITY_QUESTIONS) as ModalityQuestionId[];

interface ModalityDialogProps {
  eventId: string;
  modality: EventModality;
  hasScoring: boolean;
  onClose: () => void;
}

/** Tudo de uma modalidade: tocar numa resposta abre só a pergunta dela */
export function ModalityDialog({ eventId, modality, hasScoring, onClose }: ModalityDialogProps) {
  const question = useUrlPanel('pergunta');
  const questionId = QUESTION_IDS.find(id => id === question.value);
  const [isDeleting, setIsDeleting] = useState(false);
  const enrolled = modality.vagas_ocupadas ?? 0;
  const values = toModalityValues(modality);

  const remove = useSaveMutation({
    save: () => deleteModality(modality.id),
    getSuccessText: () => `${modality.nome} excluída`,
    errorText: 'A modalidade não foi excluída',
    refresh: queryClient => refreshModalities(queryClient, eventId),
  });

  if (questionId) {
    return <ModalityAnswerDialog eventId={eventId} modality={modality} questionId={questionId} onClose={question.close} />;
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words">{modality.nome}</DialogTitle>
          <DialogDescription className="text-base">{describeVacancies(modality)}</DialogDescription>
        </DialogHeader>
        <AnswerRows>
          {QUESTION_IDS.map(id => {
            const { label, describe } = getModalityQuestion(id);
            return <AnswerRow key={id} label={label} value={describe(values)} onEdit={() => question.open(id)} />;
          })}
        </AnswerRows>
        <div className="space-y-2">
          <Button asChild variant={hasScoring ? 'outline' : 'default'} className="w-full">
            <Link to={{ search: getSetupSearch(modality.id) }}>{hasScoring ? 'Ver a pontuação' : 'Configurar a pontuação'}</Link>
          </Button>
          <Button variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => setIsDeleting(true)}>
            Excluir modalidade
          </Button>
        </div>
        {isDeleting && (
          <ConfirmDialog
            title={`Excluir ${modality.nome}?`}
            description={enrolled === 0
              ? 'Ninguém está inscrito. Não dá para desfazer.'
              : `${enrolled === 1 ? '1 pessoa está inscrita e perde' : `${enrolled} pessoas estão inscritas e perdem`} a inscrição. Não dá para desfazer.`}
            confirmLabel="Excluir modalidade"
            destructive
            isSaving={remove.isPending}
            onConfirm={() => remove.mutate(undefined, { onSuccess: onClose, onError: () => setIsDeleting(false) })}
            onClose={() => setIsDeleting(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ModalityAnswerDialogProps {
  eventId: string;
  modality: EventModality;
  questionId: ModalityQuestionId;
  onClose: () => void;
}

function ModalityAnswerDialog({ eventId, modality, questionId, onClose }: ModalityAnswerDialogProps) {
  const { title, label, fields, getAnswer, render } = getModalityQuestion(questionId);
  const form = useForm<ModalityValues>({
    resolver: zodResolver(modalitySchema),
    shouldFocusError: false,
    defaultValues: toModalityValues(modality),
  });
  const save = useSaveMutation<ModalityValues>({
    save: values => changeModality(modality.id, getAnswer(values)),
    getSuccessText: () => `Mudança salva: ${label.toLowerCase()}`,
    errorText: 'A mudança não foi salva',
    refresh: queryClient => refreshModalities(queryClient, eventId),
  });

  return (
    <AnswerDialog title={title} hint={modality.nome} form={form} fields={fields} hideLabels={questionId === 'nome'} save={save} onClose={onClose}>
      {render({ form, answer: apply => apply(), isSelection: true })}
    </AnswerDialog>
  );
}
