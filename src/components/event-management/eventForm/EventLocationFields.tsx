import type { UseFormRegister } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EventBasicInfoFormValues } from './eventFormSchema';

const FIELDS = [
  { name: 'cidade', label: 'Cidade' },
  { name: 'estado', label: 'Estado' },
  { name: 'pais', label: 'País' },
] as const;

export function EventLocationFields({ register }: { register: UseFormRegister<EventBasicInfoFormValues> }) {
  return (
    <>
      {FIELDS.map(({ name, label }) => (
        <div key={name} className="space-y-2">
          <Label htmlFor={name}>{label}</Label>
          <Input id={name} {...register(name)} />
        </div>
      ))}
    </>
  );
}
