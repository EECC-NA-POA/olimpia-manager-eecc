import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '@/components/events/eventQuestions';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { STATES } from '@/lib/brazilStates';
import { AnswerDialog } from '../AnswerDialog';
import { createBranch } from './eventBranchesApi';

const branchSchema = z.object({
  nome: z.string().trim().min(3, 'Escreva o nome da sede').max(100, 'Use até 100 letras'),
  cidade: z.string().trim().min(3, 'Escreva a cidade').max(100, 'Use até 100 letras'),
  estado: z.string().min(1, 'Escolha o estado'),
});

type BranchValues = z.infer<typeof branchSchema>;

interface NewBranchDialogProps {
  onCreated: (branchId: string, state: string) => void;
  onClose: () => void;
}

export function NewBranchDialog({ onCreated, onClose }: NewBranchDialogProps) {
  const form = useForm<BranchValues>({
    resolver: zodResolver(branchSchema),
    shouldFocusError: false,
    defaultValues: { nome: '', cidade: '', estado: '' },
  });
  const save = useSaveMutation<BranchValues>({
    save: async values => {
      const { nome, cidade, estado } = branchSchema.parse(values);
      onCreated(await createBranch({ nome, cidade, estado }), estado);
    },
    getSuccessText: () => 'Sede criada. Toque em Salvar para ela participar.',
    errorText: 'A sede não foi criada',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });

  return (
    <AnswerDialog title="Nova sede" form={form} fields={['nome', 'cidade', 'estado']} save={save} saveLabel="Criar a sede" onClose={onClose}>
      <TextField data-autofocus form={form} name="nome" label="Nome da sede" placeholder="Porto Alegre, Centro" />
      <TextField form={form} name="cidade" label="Cidade" placeholder="Porto Alegre" />
      <FormField
        control={form.control}
        name="estado"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Estado</FormLabel>
            <Select value={field.value} onValueChange={value => form.setValue('estado', value, { shouldDirty: true, shouldValidate: true })}>
              <FormControl><SelectTrigger><SelectValue placeholder="Escolha o estado" /></SelectTrigger></FormControl>
              <SelectContent>
                {Object.entries(STATES).map(([code, name]) => <SelectItem key={code} value={code}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </AnswerDialog>
  );
}
