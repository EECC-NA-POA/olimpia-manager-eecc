import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, FULL_SCREEN } from '@/components/ui/dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { useDeleteActivity, useSaveActivity } from '@/hooks/useSchedule';
import type { Activity } from '@/lib/api/schedule';
import { cn } from '@/lib/utils';
import type { ModalityOption } from '../ModalityChecklist';
import { readActivityDraft, writeActivityDraft } from './activityDraft';
import { type ActivityForm, activitySchema, toActivityInput, toForm } from './activityForm';
import { ActivitySteps } from './ActivitySteps';
import { ActivityWindow } from './ActivityWindow';

interface ActivityDialogProps {
  eventId: string;
  draftTarget: string;
  activity: Activity | null;
  options: ModalityOption[];
  canBeForEveryone: boolean;
  onClose: () => void;
}

export function ActivityDialog({ eventId, draftTarget, activity, options, canBeForEveryone, onClose }: ActivityDialogProps) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { state } = useLocation();
  const save = useSaveActivity();
  const remove = useDeleteActivity();
  const [initial] = useState(() => toForm(activity, options));
  const [recovered, setRecovered] = useState(() => readActivityDraft(draftTarget));
  const [question, setQuestion] = useState<'leave' | 'delete' | null>(null);
  /** Salvou ou descartou: nada mais deve ser guardado */
  const isDone = useRef(false);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => { isOpen.current = false; };
  }, []);
  const isSending = useRef(false);
  const form = useForm<ActivityForm>({ resolver: zodResolver(activitySchema) as any, shouldFocusError: false, defaultValues: recovered ?? initial });

  const answers = JSON.stringify(form.watch());
  const isDirty = answers !== JSON.stringify(initial);
  useEffect(() => {
    if (!isDone.current) writeActivityDraft(draftTarget, isDirty ? JSON.parse(answers) : null);
  }, [draftTarget, answers, isDirty]);

  const discardDraft = () => {
    isDone.current = true;
    writeActivityDraft(draftTarget, null);
  };
  /** Sai de uma vez, com as perguntas que ficaram no histórico: dois "voltar" seguidos o navegador não garante */
  const close = () => {
    discardDraft();
    if (state?.fromList && state.formDepth) navigate(-state.formDepth - 1);
    else onClose();
  };
  const isBusy = save.isPending || remove.isPending;
  const handleLeave = () => {
    if (isBusy) return;
    if (isDirty) setQuestion('leave');
    else close();
  };

  const submit = async (values: ActivityForm) => {
    if (isSending.current) return;
    isSending.current = true;
    try {
      await save.mutateAsync({ eventId, id: activity?.id, activity: toActivityInput(values) });
      // Com internet lenta, a pessoa pode ter voltado para a lista antes da resposta
      if (isOpen.current) close();
      else discardDraft();
    } catch {
      // O aviso já apareceu, e o que foi preenchido continua aqui
    } finally {
      isSending.current = false;
    }
  };

  const viewProps = {
    form, options, canBeForEveryone,
    hasAudience: canBeForEveryone || options.length > 1,
    isSaving: isBusy,
    onSubmit: submit,
    onDelete: activity ? () => setQuestion('delete') : undefined,
  };

  return (
    <>
      <Dialog open onOpenChange={open => { if (!open) handleLeave(); }}>
        <DialogContent className={cn('max-w-2xl content-start max-sm:p-4', FULL_SCREEN)}>
          <DialogHeader className="text-left max-sm:px-0">
            <DialogTitle>{activity ? 'Mudar atividade' : 'Nova atividade'}</DialogTitle>
            <DialogDescription className="max-md:sr-only">Aparece na tela Cronograma dos atletas.</DialogDescription>
          </DialogHeader>

          {recovered && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900">
              <p className="min-w-[12rem] flex-1">Recuperamos o que você tinha preenchido e não salvou.</p>
              <Button type="button" variant="outline" className="bg-background" onClick={() => { form.reset(initial); setRecovered(null); }}>Começar de novo</Button>
            </div>
          )}

          {isMobile
            ? <ActivitySteps {...viewProps} wasWeekly={activity?.isWeekly ?? null} isRecovered={!!recovered} />
            : <ActivityWindow {...viewProps} onLeave={handleLeave} />}
        </DialogContent>
      </Dialog>

      {question === 'leave' && (
        <ConfirmDialog
          title="Sair sem salvar?"
          description="O que você preencheu será perdido."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar preenchendo"
          destructive
          onConfirm={close}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'delete' && activity && (
        <ConfirmDialog
          title="Excluir esta atividade?"
          description={<><strong>{activity.name}</strong> sai do cronograma de todos. Não dá para desfazer.</>}
          confirmLabel="Excluir atividade"
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutateAsync(activity.id).then(close, () => setQuestion(null))}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
}
