
import { FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { UseFormReturn } from 'react-hook-form';
import { EventFormValues } from './EventFormSchema';
import { PhotoPreview } from './PhotoPreview';

interface EventDetailsSectionProps {
  form: UseFormReturn<EventFormValues>;
}

export function EventDetailsSection({ form }: EventDetailsSectionProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
        <FormField
          control={form.control}
          name="status_evento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Situação</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="em_teste">Em teste</SelectItem>
                  <SelectItem value="suspenso">Suspenso</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="foto_evento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Link da foto (opcional)</FormLabel>
              <FormControl>
                <Input {...field} type="url" placeholder="https://" />
              </FormControl>
              <PhotoPreview url={field.value} />
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="visibilidade_publica"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4 rounded-md border p-4 md:col-span-2">
              <div className="space-y-0.5">
                <FormLabel className="text-base">
                  Página pública
                </FormLabel>
                <FormDescription>
                  O evento aparece na página principal e qualquer pessoa abre o link dele.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="has_scores"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4 rounded-md border p-4 md:col-span-2">
              <div className="space-y-0.5">
                <FormLabel className="text-base">
                  Pontuação
                </FormLabel>
                <FormDescription>
                  Os juízes lançam os resultados e os atletas acompanham.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="has_attendance"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4 rounded-md border p-4 md:col-span-2">
              <div className="space-y-0.5">
                <FormLabel className="text-base">
                  Chamada
                </FormLabel>
                <FormDescription>
                  Os monitores marcam a presença.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
    </div>
  );
}
