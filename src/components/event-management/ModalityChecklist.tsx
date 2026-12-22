import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';

export interface ModalityOption {
  id: number;
  label: string;
}

interface ModalityChecklistProps {
  legend: string;
  options: ModalityOption[];
  selectedIds: number[];
  onChange: (selectedIds: number[]) => void;
}

export function ModalityChecklist({ legend, options, selectedIds, onChange }: ModalityChecklistProps) {
  const id = useId();
  const optionIds = options.map(option => option.id);
  const isAllSelected = optionIds.every(optionId => selectedIds.includes(optionId));

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="divide-y rounded-xl border bg-card">
        {options.length > 1 && (
          <label htmlFor={`${id}-all`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 bg-muted/40 px-4 py-2 font-medium">
            <Checkbox id={`${id}-all`} checked={isAllSelected} onCheckedChange={() => onChange(isAllSelected ? [] : optionIds)} />
            Marcar todas ({options.length})
          </label>
        )}
        {options.map(option => (
          <label key={option.id} htmlFor={`${id}-${option.id}`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 px-4 py-2">
            <Checkbox
              id={`${id}-${option.id}`}
              checked={selectedIds.includes(option.id)}
              onCheckedChange={checked => onChange(checked ? [...selectedIds, option.id] : selectedIds.filter(current => current !== option.id))}
            />
            <span className="min-w-0 break-words">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
