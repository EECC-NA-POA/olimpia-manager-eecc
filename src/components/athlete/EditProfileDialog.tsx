import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { BirthDateField } from '@/components/auth/form-sections/personal-info/BirthDateField';
import { FullNameField } from '@/components/auth/form-sections/personal-info/FullNameField';
import { GenderField } from '@/components/auth/form-sections/personal-info/GenderField';
import { EditProfileFormData, editProfileSchema } from '@/components/auth/types/form-types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { MaskedInput } from '@/components/ui/masked-input';
import { parseDateOnly } from '@/lib/dates';
import { maskBrazilianPhone, onlyDigits } from '@/lib/masks';
import { supabase } from '@/lib/supabase';

interface EditProfileDialogProps {
  userId: string;
  profile: {
    nome_completo: string | null;
    telefone: string | null;
    data_nascimento: string | null;
    genero: string | null;
  };
  onClose: () => void;
}

/** Telefone de fora do Brasil tem outro formato, e a máscara cortaria o número */
const isForeignPhone = (phone: string | null) => {
  const digits = onlyDigits(phone);
  return digits.length > 11 && !digits.startsWith('55');
};

export function EditProfileDialog({ userId, profile, onClose }: EditProfileDialogProps) {
  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: async (data: EditProfileFormData) => {
      const { data: saved, error } = await supabase
        .from('usuarios')
        .update({
          nome_completo: data.nome.trim().replace(/\s+/g, ' '),
          telefone: onlyDigits(data.telefone),
          data_nascimento: format(data.data_nascimento, 'yyyy-MM-dd'),
          genero: data.genero,
        })
        .eq('id', userId)
        .select('id');
      if (error) throw error;
      if (!saved?.length) throw new Error('Perfil não foi alterado');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['athlete-profile', userId] });
      toast.success('Dados salvos');
      onClose();
    },
    onError: error => {
      console.error('Error updating profile:', error);
      toast.error('Não foi possível salvar os seus dados', { description: 'Confira a internet e tente de novo. Se continuar, fale com a organização.' });
    },
  });

  const form = useForm<EditProfileFormData>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      nome: profile.nome_completo ?? '',
      telefone: profile.telefone ?? '',
      data_nascimento: parseDateOnly(profile.data_nascimento) ?? undefined,
      genero: profile.genero ?? '',
    },
  });

  return (
    <Dialog open onOpenChange={open => { if (!open && !saveMutation.isPending) onClose(); }}>
      {/* Sem foco automático: abriria o teclado com o nome selecionado, e um toque apagaria tudo */}
      <DialogContent className="sm:max-w-[500px]" onOpenAutoFocus={event => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Editar meus dados</DialogTitle>
          <DialogDescription>Para mudar o e-mail ou o documento, fale com a organização.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(data => saveMutation.mutateAsync(data).catch(() => undefined))} className="space-y-4">
            <FullNameField form={form} />
            <FormField
              control={form.control}
              name="telefone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-700">Telefone</FormLabel>
                  <FormControl>
                    <MaskedInput
                      {...field}
                      mask={isForeignPhone(profile.telefone) ? onlyDigits : maskBrazilianPhone}
                      onValueChange={field.onChange}
                      type="tel"
                      autoComplete="tel-national"
                      placeholder="(51) 99999-9999"
                      className="bg-white text-gray-900"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <BirthDateField form={form} />
            <GenderField form={form} />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
