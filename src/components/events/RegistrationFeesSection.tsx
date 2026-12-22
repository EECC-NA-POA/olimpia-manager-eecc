import type { UseFormReturn } from 'react-hook-form';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type { EventFormValues } from './EventFormSchema';
import { MoneyInput } from './MoneyInput';

const PROFILES = [
  { key: 'athlete', title: 'Para competir' },
  { key: 'audience', title: 'Para assistir' },
] as const;

const FIELDS = [
  { name: 'pix_key', label: 'Chave PIX', placeholder: '', type: 'text' },
  { name: 'data_limite_inscricao', label: 'Data limite desta inscrição (opcional)', placeholder: '', type: 'date' },
  { name: 'contato_nome', label: 'Quem responde sobre o pagamento', placeholder: 'Nome', type: 'text' },
  { name: 'contato_telefone', label: 'WhatsApp dessa pessoa', placeholder: '(51) 99999-9999', type: 'tel' },
  { name: 'link_formulario', label: 'Link do formulário de comprovante', placeholder: 'https://', type: 'url' },
] as const;

export function RegistrationFeesSection({ form }: { form: UseFormReturn<EventFormValues> }) {
  return (
    <div className="space-y-6">
      <p className="text-base">O valor é por pessoa, não por modalidade. Dá para mudar depois em Perfis e Taxas.</p>
      {PROFILES.map(({ key, title }) => {
        const isFree = form.watch(`fees.${key}.isento`);
        return (
          <fieldset key={key} className="space-y-5 rounded-md border p-4">
            <legend className="px-1 text-lg font-semibold">{title}</legend>
            <FormField
              control={form.control}
              name={`fees.${key}.isento`}
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4 space-y-0">
                  <FormLabel className="text-base">É gratuito</FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={checked => {
                        field.onChange(checked);
                        if (checked) form.setValue(`fees.${key}.valor`, 0, { shouldValidate: true });
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            {!isFree && (
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name={`fees.${key}.valor`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor (R$)</FormLabel>
                      <FormControl><MoneyInput {...field} /></FormControl>
                      <FormDescription>Em branco também fica gratuito.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {FIELDS.map(({ name, label, placeholder, type }) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={`fees.${key}.${name}`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{label}</FormLabel>
                        <FormControl><Input {...field} type={type} placeholder={placeholder} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
