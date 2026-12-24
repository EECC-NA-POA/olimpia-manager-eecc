import { useId, useState } from 'react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Checkbox } from '@/components/ui/checkbox';
import { matchesSearch } from '@/lib/text';
import { t } from '@/i18n/t';

const SEARCH_FROM = 8;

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
  const [search, setSearch] = useState('');
  const found = options.filter(({ label }) => matchesSearch(label, search));
  const optionIds = options.map(option => option.id);
  const isAllSelected = optionIds.every(optionId => selectedIds.includes(optionId));

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      {options.length > SEARCH_FROM && (
        // Enter na busca não pode enviar o formulário
        <div className="space-y-2" onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}>
          <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />
          <p aria-live="polite" className="text-sm">{selectedIds.length === 1 ? t('1 marcada') : t`${selectedIds.length} marcadas`}</p>
        </div>
      )}
      <div className="divide-y rounded-xl border bg-card">
        {found.length === 0 && <p className="px-4 py-3">{t('Nenhuma modalidade com este nome.')}</p>}
        {options.length > 1 && !search.trim() && (
          <label htmlFor={`${id}-all`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 bg-muted/40 px-4 py-2 font-medium">
            <Checkbox id={`${id}-all`} checked={isAllSelected} onCheckedChange={() => onChange(isAllSelected ? [] : optionIds)} />
            {t`Marcar todas (${options.length})`}
          </label>
        )}
        {found.map(option => (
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
