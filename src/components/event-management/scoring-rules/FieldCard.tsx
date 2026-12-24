import { useId } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { type FormField, hasLimits, type ModelForm } from '@/lib/scoringModelForm';
import { bit, rich, t } from '@/i18n/t';

interface FieldCardProps {
  form: ModelForm;
  field: FormField;
  error: string | null;
  onChange: (changes: Partial<FormField>) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove?: () => void;
}

const TYPES = [
  { value: 'number', label: t('Número') },
  { value: 'integer', label: t('Número inteiro') },
  { value: 'text', label: t('Texto livre') },
  { value: 'select', label: t('Lista de opções') },
];

export function FieldCard({ form, field, error, onChange, onMoveUp, onMoveDown, onRemove }: FieldCardProps) {
  const id = useId();
  const isMain = field.uid === form.mainUid;
  const isCalculated = !!field.extras.calculo;
  const name = field.label.trim() || t('campo novo');

  return (
    <li className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{isMain ? t('Resultado principal') : t('Campo extra')}</p>
        <div className="flex">
          <Button type="button" variant="ghost" size="icon" disabled={!onMoveUp} aria-label={t`Subir ${name}`} onClick={onMoveUp}><ArrowUp className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" disabled={!onMoveDown} aria-label={t`Descer ${name}`} onClick={onMoveDown}><ArrowDown className="h-4 w-4" /></Button>
          {onRemove && (
            <Button type="button" variant="ghost" size="icon" className="text-red-700 hover:bg-red-50 hover:text-red-700" aria-label={t`Tirar ${name}`} onClick={onRemove}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${id}-label`}>{t('Nome que o juiz vê')}</Label>
          <Input
            id={`${id}-label`}
            autoComplete="off"
            value={field.label}
            onChange={event => onChange({ label: event.target.value })}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
        {!isMain && !field.extras.parte && (
          <div className="space-y-2">
            <Label htmlFor={`${id}-type`}>{t('O que se preenche')}</Label>
            <Select value={field.type} onValueChange={type => onChange({ type })}>
              <SelectTrigger id={`${id}-type`}><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {!isMain && field.type === 'select' && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-options`}>{t('Opções, uma em cada linha')}</Label>
          <Textarea id={`${id}-options`} className="text-base" rows={4} value={field.options} onChange={event => onChange({ options: event.target.value })} />
        </div>
      )}
      {hasLimits(form, field) && (
        <div className="grid grid-cols-2 gap-4">
          {(['min', 'max'] as const).map(limit => (
            <div key={limit} className="space-y-2">
              <Label htmlFor={`${id}-${limit}`}>{rich`${limit === 'min' ? bit`Menor valor` : bit`Maior valor`} ${<span className="font-normal text-muted-foreground">{bit`(opcional)`}</span>}`}</Label>
              <Input id={`${id}-${limit}`} inputMode="decimal" autoComplete="off" value={field[limit]} onChange={event => onChange({ [limit]: event.target.value })} />
            </div>
          ))}
        </div>
      )}
      {isCalculated ? (
        <p className="text-sm">{t('O sistema calcula com o que o juiz preenche nos outros campos.')}</p>
      ) : (
        <div className="flex min-h-[var(--tap-field)] items-center justify-between gap-4">
          <Label htmlFor={`${id}-required`}>{t('O juiz é obrigado a preencher')}</Label>
          <Switch id={`${id}-required`} checked={field.required} onCheckedChange={required => onChange({ required })} />
        </div>
      )}
      {error && <p id={`${id}-error`} role="alert" data-form-error className="text-sm text-red-700">{error}</p>}
    </li>
  );
}
