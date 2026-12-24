import { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export function SearchInput({ value, onChange, label = t('Buscar por nome') }: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={cn('pl-9 [&::-webkit-search-cancel-button]:hidden', value && 'pr-12')}
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('Limpar busca')}
          onClick={() => { onChange(''); inputRef.current?.focus(); }}
          className="absolute right-0 top-1/2 -translate-y-1/2 text-muted-foreground"
        >
          <X />
        </Button>
      )}
    </div>
  );
}
