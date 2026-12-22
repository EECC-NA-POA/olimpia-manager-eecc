import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveActivity } from '@/hooks/useSchedule';
import { type Activity, type ActivityInput, WEEKDAYS, type WeeklySlot } from '@/lib/api/schedule';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { ModalityChecklist, type ModalityOption } from '../ModalityChecklist';

interface ActivityDialogProps {
  eventId: string;
  activity: Activity | null;
  options: ModalityOption[];
  canBeForEveryone: boolean;
  onClose: () => void;
}

const getInitial = (activity: Activity | null, options: ModalityOption[]): ActivityInput => activity ?? {
  name: '',
  date: '',
  start: '',
  end: '',
  place: '',
  isWeekly: false,
  slots: [],
  repeatUntil: '',
  isForEveryone: false,
  modalityIds: options.length === 1 ? [options[0].id] : [],
};

export function ActivityDialog({ eventId, activity, options, canBeForEveryone, onClose }: ActivityDialogProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const isSending = useRef(false);
  const save = useSaveActivity();
  const [initial] = useState(() => getInitial(activity, options));
  const [form, setForm] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const change = (changes: Partial<ActivityInput>) => setForm(current => ({ ...current, ...changes }));
  const changeSlot = (weekday: string, changes: Partial<WeeklySlot>) =>
    setForm(current => ({ ...current, slots: current.slots.map(slot => slot.weekday === weekday ? { ...slot, ...changes } : slot) }));
  const toggleWeekday = (weekday: string) =>
    setForm(current => ({
      ...current,
      slots: current.slots.some(slot => slot.weekday === weekday)
        ? current.slots.filter(slot => slot.weekday !== weekday)
        : WEEKDAYS.flatMap(({ value }) => {
            const existing = current.slots.find(slot => slot.weekday === value);
            if (existing) return [existing];
            return value === weekday ? [{ weekday, start: '', end: '', place: '' }] : [];
          }),
    }));

  const isSlotIncomplete = (slot: WeeklySlot) => !slot.start || !slot.end || !slot.place.trim();
  const errors = {
    name: !form.name.trim() && 'Escreva o nome da atividade.',
    date: !form.isWeekly && !form.date && 'Escolha o dia.',
    time: !form.isWeekly && (!form.start || !form.end) && 'Preencha a hora do início e do fim.',
    weekdays: form.isWeekly && form.slots.length === 0 && 'Marque pelo menos um dia da semana.',
    slots: form.isWeekly && form.slots.some(isSlotIncomplete),
    modalities: !form.isForEveryone && form.modalityIds.length === 0 && 'Marque pelo menos uma modalidade.',
  };

  const handleClose = () => {
    if (save.isPending) return;
    if (JSON.stringify(form) !== JSON.stringify(initial)) setIsLeaving(true);
    else onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSending.current) return;
    if (Object.values(errors).some(Boolean)) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    isSending.current = true;
    save.mutate({ eventId, id: activity?.id, activity: { ...form, name: form.name.trim(), place: form.place.trim() } }, {
      onSuccess: onClose,
      onSettled: () => { isSending.current = false; },
    });
  };

  return (
    <>
      <Dialog open onOpenChange={open => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{activity ? 'Editar atividade' : 'Nova atividade'}</DialogTitle>
            <DialogDescription>Aparece na tela Cronograma dos atletas.</DialogDescription>
          </DialogHeader>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor={`${id}-name`}>Nome da atividade</Label>
              <Input id={`${id}-name`} placeholder="Ex.: Treino de vôlei" value={form.name} onChange={event => change({ name: event.target.value })} />
              <FieldError show={showErrors}>{errors.name}</FieldError>
            </div>

            <CheckRow id={`${id}-weekly`} checked={form.isWeekly} onChange={isWeekly => change({ isWeekly })}>Repete toda semana</CheckRow>

            {form.isWeekly ? (
              <>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Em quais dias?</legend>
                  <FieldError show={showErrors}>{errors.weekdays}</FieldError>
                  {WEEKDAYS.map(({ value, label }) => {
                    const slot = form.slots.find(({ weekday }) => weekday === value);
                    return (
                      <div key={value} className="rounded-xl border bg-card px-4">
                        <CheckRow id={`${id}-${value}`} checked={!!slot} onChange={() => toggleWeekday(value)}>{label}</CheckRow>
                        {slot && (
                          <div className="space-y-3 pb-4">
                            <TimeFields
                              id={`${id}-${value}`}
                              start={slot.start}
                              end={slot.end}
                              onChange={changes => changeSlot(value, changes)}
                            />
                            <div className="space-y-2">
                              <Label htmlFor={`${id}-${value}-place`}>Local</Label>
                              <Input id={`${id}-${value}-place`} value={slot.place} onChange={event => changeSlot(value, { place: event.target.value })} />
                            </div>
                            <FieldError show={showErrors}>{isSlotIncomplete(slot) && 'Preencha o início, o fim e o local deste dia.'}</FieldError>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </fieldset>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-until`}>Repete até (opcional)</Label>
                  <Input id={`${id}-until`} type="date" value={form.repeatUntil} onChange={event => change({ repeatUntil: event.target.value })} />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-date`}>Dia</Label>
                  <Input id={`${id}-date`} type="date" value={form.date} onChange={event => change({ date: event.target.value })} />
                  <FieldError show={showErrors}>{errors.date}</FieldError>
                </div>
                <div className="space-y-2">
                  <TimeFields id={id} start={form.start} end={form.end} onChange={change} />
                  <FieldError show={showErrors}>{errors.time}</FieldError>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-place`}>Local (opcional)</Label>
                  <Input id={`${id}-place`} value={form.place} onChange={event => change({ place: event.target.value })} />
                </div>
              </>
            )}

            {canBeForEveryone && (
              <CheckRow id={`${id}-everyone`} checked={form.isForEveryone} onChange={isForEveryone => change({ isForEveryone })}>
                É para todos do evento, de qualquer modalidade
              </CheckRow>
            )}
            {!form.isForEveryone && (
              <div className="space-y-2">
                <ModalityChecklist legend="Para quais modalidades?" options={options} selectedIds={form.modalityIds} onChange={modalityIds => change({ modalityIds })} />
                <FieldError show={showErrors}>{errors.modalities}</FieldError>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={handleClose}>Voltar</Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar atividade
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {isLeaving && (
        <ConfirmDialog
          title="Sair sem salvar?"
          description="O que você preencheu será perdido."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar preenchendo"
          destructive
          onConfirm={onClose}
          onClose={() => setIsLeaving(false)}
        />
      )}
    </>
  );
}

const FieldError = ({ show, children }: { show: boolean; children: string | false }) =>
  show && children ? <p role="alert" data-form-error className="text-sm text-red-700">{children}</p> : null;

interface CheckRowProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

const CheckRow = ({ id, checked, onChange, children }: CheckRowProps) => (
  <label htmlFor={id} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 font-medium">
    <Checkbox id={id} checked={checked} onCheckedChange={value => onChange(!!value)} />
    {children}
  </label>
);

interface TimeFieldsProps {
  id: string;
  start: string;
  end: string;
  onChange: (changes: { start?: string; end?: string }) => void;
}

const TimeFields = ({ id, start, end, onChange }: TimeFieldsProps) => (
  <div className="grid grid-cols-2 gap-3">
    <div className="space-y-2">
      <Label htmlFor={`${id}-start`}>Início</Label>
      <Input id={`${id}-start`} type="time" value={start} onChange={event => onChange({ start: event.target.value })} />
    </div>
    <div className="space-y-2">
      <Label htmlFor={`${id}-end`}>Fim</Label>
      <Input id={`${id}-end`} type="time" value={end} onChange={event => onChange({ end: event.target.value })} />
    </div>
  </div>
);
