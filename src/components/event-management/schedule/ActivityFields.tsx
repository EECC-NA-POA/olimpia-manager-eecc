import { type ReactNode, useId } from 'react';
import { format } from 'date-fns';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WEEKDAYS, type WeeklySlot } from '@/lib/api/schedule';
import { cn } from '@/lib/utils';
import { ModalityChecklist, type ModalityOption } from '../ModalityChecklist';
import { type ActivityForm, hasDayTimes } from './activityForm';
import { getWeekdayLabel } from './activityText';
import { lowerDay } from '@/i18n/format';
import { t } from '@/i18n/t';

interface FieldsProps {
  form: UseFormReturn<ActivityForm>;
}

const FieldError = ({ children }: { children: string | undefined }) =>
  children ? <p role="alert" data-form-error className="text-sm text-red-700">{children}</p> : null;

interface TextFieldProps extends FieldsProps {
  name: 'name' | 'place' | 'date' | 'start' | 'end' | 'repeatUntil';
  label: string;
  type?: 'text' | 'date' | 'time';
  placeholder?: string;
}

function TextField({ form, name, label, type = 'text', placeholder }: TextFieldProps) {
  const id = useId();
  const value = form.watch(name);
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-base">{label}</Label>
      <Input
        id={id}
        type={type}
        placeholder={placeholder}
        className="text-base"
        // Começou a corrigir: o aviso sai. O de "fim antes do início" fica embaixo do fim.
        {...form.register(name, { onChange: () => form.clearErrors(name === 'start' ? ['start', 'end'] : name) })}
      />
      <FieldError>{form.formState.errors[name]?.message}</FieldError>
      {type === 'date' && value && value < format(new Date(), 'yyyy-MM-dd') && <p role="status" className="text-sm text-amber-800">{t('Este dia já passou.')}</p>}
    </div>
  );
}

const setSlots = (form: UseFormReturn<ActivityForm>, slots: WeeklySlot[]) => {
  form.setValue('slots', slots);
  form.clearErrors('slots');
};

interface SlotFieldProps extends FieldsProps {
  index: number;
  name: 'start' | 'end' | 'place';
  label: string;
  type?: 'text' | 'time';
}

/** Campo de um dia da semana só */
function SlotField({ form, index, name, label, type = 'text' }: SlotFieldProps) {
  const id = useId();
  const slots = form.watch('slots');
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-base">{label}</Label>
      <Input
        id={id}
        type={type}
        className="text-base"
        value={slots[index][name]}
        onChange={event => {
          form.setValue('slots', slots.map((slot, position) => position === index ? { ...slot, [name]: event.target.value } : slot));
          form.clearErrors(`slots.${index}`);
        }}
      />
      <FieldError>{form.formState.errors.slots?.[index]?.[name]?.message}</FieldError>
    </div>
  );
}

const TextButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <Button type="button" variant="link" className="h-auto whitespace-normal px-0 text-left text-base font-semibold underline" onClick={onClick}>{children}</Button>
);

/** Abre os campos de cada dia, já preenchidos com o que valia para todos */
const PerDayButton = ({ form, children }: FieldsProps & { children: string }) => {
  const [slots, isPerDay, start, end, place] = form.watch(['slots', 'isPerDay', 'start', 'end', 'place']);
  if (isPerDay || slots.length < 2) return null;
  return (
    <TextButton onClick={() => { setSlots(form, slots.map(slot => ({ ...slot, start, end, place }))); form.setValue('isPerDay', true); }}>
      {children}
    </TextButton>
  );
};

export const NameField = ({ form }: FieldsProps) =>
  <TextField form={form} name="name" label={t('Nome da atividade')} placeholder={t('Ex.: Treino de vôlei')} />;

function WeekdayButtons({ form }: FieldsProps) {
  const slots = form.watch('slots');
  const toggle = (weekday: string) => {
    const others = slots.filter(slot => slot.weekday !== weekday);
    const isNew = others.length === slots.length;
    // O dia novo já vem com o horário e o lugar do último marcado
    const next = isNew ? [...others, { start: '', end: '', place: '', ...slots[slots.length - 1], weekday }] : others;
    setSlots(form, WEEKDAYS.flatMap(({ value }) => next.filter(slot => slot.weekday === value)));
  };
  return (
    <div className="space-y-2">
      <div role="group" aria-label={t('Dias da semana')} className="grid grid-cols-4 gap-1 min-[360px]:grid-cols-7 min-[360px]:gap-0.5 sm:gap-1.5">
        {WEEKDAYS.map(({ value, label }) => {
          const isOn = slots.some(({ weekday }) => weekday === value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isOn}
              aria-label={label}
              onClick={() => toggle(value)}
              className={cn(
                'min-h-12 rounded-lg border-2 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background'
              )}
            >
              {label.slice(0, 3)}
            </button>
          );
        })}
      </div>
      <FieldError>{form.formState.errors.slots?.message}</FieldError>
    </div>
  );
}

export function WhenFields({ form }: FieldsProps) {
  const values = form.watch();
  if (!values.isWeekly) {
    return (
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1"><TextField form={form} name="date" label={t('Dia')} type="date" /></div>
        <TextField form={form} name="start" label={t('Início')} type="time" />
        <TextField form={form} name="end" label={t('Fim')} type="time" />
      </div>
    );
  }

  const [first] = values.slots;
  return (
    <div className="space-y-4">
      <WeekdayButtons form={form} />
      {hasDayTimes(values) ? (
        <div className="space-y-4">
          {values.slots.map(({ weekday }, index) => (
            <div key={weekday} role="group" aria-label={getWeekdayLabel(weekday)} className="space-y-2">
              <p className="font-semibold">{getWeekdayLabel(weekday)}</p>
              <div className="grid grid-cols-2 gap-3">
                <SlotField form={form} index={index} name="start" label={t('Início')} type="time" />
                <SlotField form={form} index={index} name="end" label={t('Fim')} type="time" />
              </div>
            </div>
          ))}
          {first && (
            <TextButton onClick={() => {
              form.setValue('start', first.start);
              form.setValue('end', first.end);
              form.setValue('place', first.place);
              form.setValue('isPerDay', false);
              form.clearErrors();
            }}>
              {t('Usar o mesmo horário e lugar em todos os dias')}
            </TextButton>
          )}
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-2 gap-3">
            <TextField form={form} name="start" label={t('Início')} type="time" />
            <TextField form={form} name="end" label={t('Fim')} type="time" />
          </div>
          <PerDayButton form={form}>{t('Um dos dias tem outro horário')}</PerDayButton>
        </div>
      )}
      <TextField form={form} name="repeatUntil" label={t('Até quando? (se tiver fim)')} type="date" />
    </div>
  );
}

export function PlaceFields({ form }: FieldsProps) {
  const values = form.watch();
  if (hasDayTimes(values)) {
    return (
      <div className="space-y-4">
        {values.slots.map(({ weekday }, index) => (
          <SlotField key={weekday} form={form} index={index} name="place" label={t`Local de ${lowerDay(getWeekdayLabel(weekday))}`} />
        ))}
      </div>
    );
  }
  return (
    <div>
      <TextField form={form} name="place" label={values.isWeekly ? t('Local') : t('Local (opcional)')} placeholder={t('Ex.: Ginásio Municipal')} />
      {values.isWeekly && <PerDayButton form={form}>{t('Um dos dias é em outro lugar')}</PerDayButton>}
    </div>
  );
}

interface AudienceFieldsProps extends FieldsProps {
  options: ModalityOption[];
  canBeForEveryone: boolean;
}

export function AudienceFields({ form, options, canBeForEveryone }: AudienceFieldsProps) {
  const [isForEveryone, modalityIds] = form.watch(['isForEveryone', 'modalityIds']);
  const change = (name: 'isForEveryone' | 'modalityIds', value: boolean | number[]) => {
    form.setValue(name, value);
    form.clearErrors('modalityIds');
  };
  return (
    <div className="space-y-4">
      {canBeForEveryone && (
        <ChoiceList
          isSelection
          label={t('Para quem é')}
          choices={[{ value: 'everyone', label: t('Todos do evento') }, { value: 'some', label: t('Só algumas modalidades') }]}
          value={isForEveryone ? 'everyone' : 'some'}
          onPick={value => change('isForEveryone', value === 'everyone')}
        />
      )}
      {!isForEveryone && (
        <div className="space-y-2">
          <FieldError>{form.formState.errors.modalityIds?.message}</FieldError>
          <ModalityChecklist legend={t('Quais modalidades?')} options={options} selectedIds={modalityIds} onChange={ids => change('modalityIds', ids)} />
        </div>
      )}
    </div>
  );
}

/** Festa de encerramento passa da meia-noite: em vez de barrar, pergunta */
export function NextDayQuestion({ form, onConfirm }: FieldsProps & { onConfirm: () => void }) {
  const nights = form.formState.errors.confirmedNights?.message;
  if (!nights) return null;
  return (
    <ConfirmDialog
      title={t('Termina no dia seguinte?')}
      description={t`Você colocou ${nights}.`}
      confirmLabel={t('Sim, no dia seguinte')}
      cancelLabel={t('Corrigir')}
      onConfirm={() => {
        form.clearErrors('confirmedNights');
        form.setValue('confirmedNights', nights);
        onConfirm();
      }}
      onClose={() => form.clearErrors('confirmedNights')}
    />
  );
}
