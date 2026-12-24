import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FOUL, getFieldFormat, PASS } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { rich, t, tSaved } from '@/i18n/t';

interface ScoreFieldInputProps {
  field: CampoModelo;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  /** Entra na conta do resultado: a ficha já explica como preencher, uma vez só */
  isPart?: boolean;
  /** Onde a digitação começa */
  isFirst?: boolean;
  /** No tempo, começar pelos minutos. Sem isto, pelos segundos. */
  startsWithMinutes?: boolean;
  /** Como o valor digitado será gravado */
  preview?: string;
}

const HINTS: Partial<Record<ReturnType<typeof getFieldFormat>, string>> = {
  distancia: t('Em metros. Exemplo: 5,32'),
  pontos: t('Exemplo: 8,5'),
};
/** O teclado de números do celular não tem o X. No computador ele se digita, e o Tab vai direto para a próxima tentativa. */
const MISSES = [{ text: FOUL.text, label: t('Queimou') }, { text: PASS.text, label: t('Passou a vez') }];
/** O número digitado é o que se compara com o papel, em pé e no sol. O exemplo dentro do campo continua pequeno. */
const NUMBER = '!text-xl font-semibold placeholder:text-base placeholder:font-normal';
/** Vitória, ponto e gol de jogo não têm vírgula */
const GAME_HINT = t('Exemplo: 3');

export function ScoreFieldInput({ field, value, onChange, error, preview, isPart, isFirst, startsWithMinutes }: ScoreFieldInputProps) {
  const id = useId();
  const format = getFieldFormat(field);
  const { min, max, placeholder, decide } = field.metadados ?? {};
  const hint = placeholder || (decide ? GAME_HINT : !isPart ? HINTS[format] : format === 'distancia' || max === undefined ? undefined : t`De ${min ?? 0} a ${max}`.replace(/\./g, ','));
  /** O tempo e a distância mostram embaixo como vão ficar. O lugar já existe, para nada pular na primeira tecla. */
  const hasPreview = format === 'tempo' || format === 'distancia';
  const canMiss = isPart && format === 'distancia';
  const missed = MISSES.find(({ text }) => text === value.trim().toUpperCase());
  const described = { 'aria-invalid': !!error, 'aria-describedby': `${id}-help` };
  const label = (
    <>
      {tSaved(field.rotulo_campo)}
      {!field.obrigatorio && !isPart && <span className="font-normal text-muted-foreground"> {t('(opcional)')}</span>}
    </>
  );
  const help = (
    <div id={`${id}-help`} className={cn('text-sm', hasPreview && 'min-h-5')}>
      {error ? <p role="alert" className="text-red-700">{error}</p>
        : preview && hasPreview && !missed ? <p>{rich`Vai ficar ${<strong className="whitespace-nowrap">{preview}</strong>}`}</p>
        : hint && <p className="text-muted-foreground">{hint}</p>}
    </div>
  );

  // O teclado de números do celular não tem dois pontos
  if (format === 'tempo') {
    const [minutes, seconds] = value.includes(':') ? value.split(':') : ['', value];
    const change = (nextMinutes: string, nextSeconds: string) =>
      onChange(nextMinutes || nextSeconds ? `${nextMinutes}:${nextSeconds}` : '');
    return (
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{label}</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor={`${id}-minutes`} className="font-normal">{t('Minutos')}</Label>
            <Input id={`${id}-minutes`} className={NUMBER} data-start={isFirst && startsWithMinutes || undefined} inputMode="numeric" autoComplete="off" value={minutes} onChange={event => change(event.target.value.replace(/\D/g, ''), seconds)} {...described} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${id}-seconds`} className="font-normal">{t('Segundos')}</Label>
            <Input
              id={`${id}-seconds`}
              className={NUMBER}
              data-start={isFirst && !startsWithMinutes || undefined}
              inputMode="decimal"
              autoComplete="off"
              placeholder="12,5"
              value={seconds}
              // Tempo colado inteiro ("1:02,5") vai para os dois campos
              onChange={event => {
                const [first, ...rest] = event.target.value.split(':');
                if (rest.length > 0) change(first.replace(/\D/g, ''), rest.join(''));
                else change(minutes, first);
              }}
              {...described}
            />
          </div>
        </div>
        {help}
      </fieldset>
    );
  }

  return (
    <div className="space-y-2">
      <Label id={`${id}-label`} htmlFor={id}>{label}</Label>
      {format === 'select' ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={id} {...described}><SelectValue placeholder={t('Escolha')} /></SelectTrigger>
          <SelectContent>
            {field.metadados!.opcoes!.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <Input
            id={id}
            // Só o teclado comum tem o sinal de menos
            inputMode={format === 'text' || (field.metadados?.min ?? 0) < 0 ? 'text' : format === 'integer' ? 'numeric' : 'decimal'}
            autoComplete="off"
            className={cn('flex-[1_1_4rem]', format !== 'text' && NUMBER, canMiss && 'px-2')}
            value={value}
            onChange={event => onChange(event.target.value)}
            {...described}
          />
          {canMiss && MISSES.map(miss => (
            <Button
              key={miss.text}
              type="button"
              variant="outline"
              tabIndex={-1}
              aria-pressed={miss === missed}
              aria-describedby={`${id}-label`}
              className={cn('min-h-[var(--tap-field)] px-2', miss === missed && 'border-primary bg-primary/10')}
              onClick={() => onChange(miss === missed ? '' : miss.text)}
            >
              {miss.label}
            </Button>
          ))}
        </div>
      )}
      {help}
    </div>
  );
}
