import { type ReactNode, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { FormAlert } from '@/components/auth/FormAlert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import type { Branch } from '@/types/api';
import { BasicInfoSection } from '../BasicInfoSection';
import { BranchSelectionSection } from '../BranchSelectionSection';
import { DateSelectionSection } from '../DateSelectionSection';
import { EventDetailsSection } from '../EventDetailsSection';
import { EventInfoFields } from '../EventInfoFields';
import { useCreateEvent } from '../hooks/useCreateEvent';
import { LocationSection } from '../LocationSection';
import { RegistrationFeesSection } from '../RegistrationFeesSection';
import type { CreatedEvent } from '../services/eventCreationService';

interface CreateEventFormProps {
  branches: Branch[];
  ownBranch?: Branch;
  isSaving: boolean;
  onSavingChange: (isSaving: boolean) => void;
  onCreated: (created: CreatedEvent) => void;
  onClose: () => void;
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-5 border-t pt-6 first:border-t-0 first:pt-0">
    <h3 className="text-xl font-semibold text-olimpics-green-deep">{title}</h3>
    {children}
  </section>
);

export function CreateEventForm({ branches, ownBranch, isSaving, onSavingChange, onCreated, onClose }: CreateEventFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { form, error, onSubmit } = useCreateEvent({ ownBranch, onSavingChange, onCreated });
  const info = form.watch('info');

  const changeInfo = (next: typeof info) => {
    form.setValue('info', next, { shouldDirty: true });
    // Quem organiza também participa
    const host = next.hostBranch !== info.hostBranch && branches.find(branch => branch.nome === next.hostBranch);
    const selected = form.getValues('selectedBranches');
    if (host && !selected.includes(host.id)) form.setValue('selectedBranches', [...selected, host.id], { shouldValidate: true });
  };

  return (
    <Form {...form}>
      <form ref={formRef} noValidate onSubmit={form.handleSubmit(onSubmit, () => scrollToFirstError(formRef.current))} className="space-y-8">
        <Section title="O evento"><BasicInfoSection form={form} /></Section>
        <Section title="Quando"><DateSelectionSection form={form} /></Section>
        <Section title="Onde e quem organiza">
          <div className="grid gap-5 md:grid-cols-2">
            <LocationSection form={form} />
            <EventInfoFields info={info} onChange={changeInfo} branchNames={branches.map(branch => branch.nome)} />
          </div>
        </Section>
        <Section title="Sedes que participam"><BranchSelectionSection form={form} branches={branches} /></Section>
        <Section title="Quanto custa"><RegistrationFeesSection form={form} /></Section>
        <Section title="Página e recursos"><EventDetailsSection form={form} /></Section>

        {error && <FormAlert message={error} />}
        <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" size="lg" className="text-base" onClick={onClose} disabled={isSaving}>Cancelar</Button>
          <Button type="submit" size="lg" className="text-base" disabled={isSaving}>
            {isSaving && <Loader2 className="animate-spin" />}
            {isSaving ? 'Criando o evento...' : 'Criar evento'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
