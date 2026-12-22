import { useRef } from 'react';
import { EventInfoFields } from '@/components/events/EventInfoFields';
import { PhotoPreview } from '@/components/events/PhotoPreview';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useBranchData } from '@/hooks/dashboard/useBranchData';
import type { Event } from '@/lib/types/database';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { EventBasicDetailsFields } from './eventForm/EventBasicDetailsFields';
import { EventDateFields } from './eventForm/EventDateFields';
import { EventDescriptionField } from './eventForm/EventDescriptionField';
import { EventLocationFields } from './eventForm/EventLocationFields';
import { useEventBasicInfoForm } from './eventForm/useEventBasicInfoForm';
import { EventPublicPage } from './EventPublicPage';

const SWITCHES = [
  { name: 'visibilidade_publica', label: 'Página pública', description: 'O evento aparece na página principal e qualquer pessoa abre o link dele.' },
  { name: 'has_scores', label: 'Pontuação', description: 'Os juízes lançam os resultados e os atletas acompanham.' },
  { name: 'has_attendance', label: 'Chamada', description: 'Os monitores marcam a presença.' },
] as const;

export function EventBasicInfo({ eventData }: { eventData: Event }) {
  const formRef = useRef<HTMLFormElement>(null);
  const { form, save, isSaving } = useEventBasicInfoForm(eventData);
  const { branches = [] } = useBranchData();
  const { register, watch, setValue, handleSubmit, formState: { errors, isDirty } } = form;

  return (
    <div className="space-y-6">
      <EventPublicPage event={eventData} />
      <Card>
        <CardContent className="pt-6">
          <form ref={formRef} noValidate onSubmit={handleSubmit(data => save(data), () => scrollToFirstError(formRef.current))} className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <EventBasicDetailsFields
                register={register}
                errors={errors}
                handleTipoChange={value => setValue('tipo', value as Event['tipo'], { shouldDirty: true })}
                handleStatusChange={value => setValue('status_evento', value as Event['status_evento'], { shouldDirty: true })}
                statusValue={watch('status_evento')}
                tipoValue={watch('tipo')}
              />
              <div className="space-y-2">
                <Label htmlFor="foto_evento">Link da foto (opcional)</Label>
                <Input id="foto_evento" type="url" placeholder="https://" {...register('foto_evento')} />
                <PhotoPreview url={watch('foto_evento')} />
              </div>
              <EventDateFields register={register} errors={errors} />
              <EventLocationFields register={register} />
              <EventInfoFields
                info={watch('info')}
                onChange={info => setValue('info', info, { shouldDirty: true })}
                branchNames={branches.map(branch => branch.nome)}
              />
            </div>

            <EventDescriptionField register={register} errors={errors} />

            <div className="divide-y rounded-md border px-4">
              {SWITCHES.map(({ name, label, description }) => (
                <div key={name} className="flex items-center justify-between gap-4 py-4">
                  <Label htmlFor={name} className="flex-1 text-base">
                    {label}
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">{description}</span>
                  </Label>
                  <Switch id={name} checked={watch(name)} onCheckedChange={checked => setValue(name, checked, { shouldDirty: true })} />
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
              {isDirty && !isSaving && <p className="text-base font-medium">Há mudanças que ainda não foram salvas.</p>}
              <Button type="submit" size="lg" className="text-base" disabled={isSaving || !isDirty}>
                {isSaving ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
