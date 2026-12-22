import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EventBasicInfoFormValues } from './eventFormSchema';

const DATES = [
  { name: 'data_inicio_evento', label: 'O evento começa em' },
  { name: 'data_fim_evento', label: 'O evento termina em' },
  { name: 'data_inicio_inscricao', label: 'As inscrições abrem em' },
  { name: 'data_fim_inscricao', label: 'As inscrições terminam em' },
] as const;

interface EventDateFieldsProps {
  register: UseFormRegister<EventBasicInfoFormValues>;
  errors: FieldErrors<EventBasicInfoFormValues>;
}

export function EventDateFields({ register, errors }: EventDateFieldsProps) {
  return (
    <>
      {DATES.map(({ name, label }) => (
        <div key={name} className="space-y-2">
          <Label htmlFor={name}>{label}</Label>
          <Input id={name} type="date" aria-invalid={!!errors[name]} {...register(name)} />
          {errors[name] && <p className="text-sm text-red-700">{errors[name]?.message}</p>}
        </div>
      ))}
    </>
  );
}
