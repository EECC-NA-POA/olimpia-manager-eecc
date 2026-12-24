import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { BirthDateField } from '@/components/auth/form-sections/personal-info/BirthDateField';
import { FullNameField } from '@/components/auth/form-sections/personal-info/FullNameField';
import { type EditProfileFormData, editProfileSchema } from '@/components/auth/types/form-types';
import { ChoiceList } from '@/components/ui/choice-list';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { MaskedInput } from '@/components/ui/masked-input';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { parseDateOnly } from '@/lib/dates';
import { maskBrazilianPhone, onlyDigits } from '@/lib/masks';
import { supabase } from '@/lib/supabase';
import { t, tSaved } from '@/i18n/t';

export type ProfileField = keyof EditProfileFormData;

const CHANGES_MODALITIES = t('Isto muda as modalidades que aparecem para você.');

const QUESTIONS: Record<ProfileField, { title: string; hint?: string }> = {
  nome: { title: t('Qual é o seu nome completo?') },
  data_nascimento: { title: t('Quando você nasceu?'), hint: CHANGES_MODALITIES },
  genero: { title: t('Qual é o seu gênero?'), hint: CHANGES_MODALITIES },
  telefone: { title: t('Qual é o seu telefone?'), hint: t('De preferência, o que tem WhatsApp.') },
};

/** O que vai para o banco: só o dado que a pessoa abriu para mudar */
const TO_COLUMN: Record<ProfileField, (data: EditProfileFormData) => Record<string, string>> = {
  nome: ({ nome }) => ({ nome_completo: nome.trim().replace(/\s+/g, ' ') }),
  data_nascimento: ({ data_nascimento }) => ({ data_nascimento: format(data_nascimento, 'yyyy-MM-dd') }),
  genero: ({ genero }) => ({ genero }),
  telefone: ({ telefone }) => ({ telefone: onlyDigits(telefone) }),
};

const GENDERS = ['Feminino', 'Masculino'].map(gender => ({ value: gender, label: tSaved(gender) }));

/** Telefone de fora do Brasil tem outro formato, e a máscara cortaria o número */
const isForeignPhone = (phone: string | null) => {
  const digits = onlyDigits(phone);
  return digits.length > 11 && !digits.startsWith('55');
};

interface EditProfileDialogProps {
  field: ProfileField;
  userId: string;
  profile: {
    nome_completo: string | null;
    telefone: string | null;
    data_nascimento: string | null;
    genero: string | null;
  };
  onClose: () => void;
}

/** Muda um dado do perfil por vez */
export function EditProfileDialog({ field, userId, profile, onClose }: EditProfileDialogProps) {
  const queryClient = useQueryClient();
  const { reloadProfile } = useAuth();
  const { title, hint } = QUESTIONS[field];

  const saveMutation = useMutation({
    mutationFn: async (data: EditProfileFormData) => {
      const { data: saved, error } = await supabase
        .from('usuarios')
        .update(TO_COLUMN[field](data))
        .eq('id', userId)
        .select('id');
      if (error) throw error;
      if (!saved?.length) throw new Error(t('Perfil não foi alterado'));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['athlete-profile', userId] });
      // O nome do menu vem daqui
      reloadProfile();
      toast.success(t('Dados salvos'));
      onClose();
    },
    onError: error => {
      console.error('Error updating profile:', error);
      toast.error(t('Não foi possível salvar os seus dados'), { description: t('Confira a internet e tente de novo. Se continuar, fale com a organização.') });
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

  // Confere só a pergunta aberta: um cadastro antigo com outro dado incompleto não impede de salvar este
  const save = async () => {
    if (await form.trigger(field)) saveMutation.mutate(form.getValues());
  };

  const inputs: Record<ProfileField, ReactNode> = {
    nome: <FullNameField form={form} />,
    data_nascimento: <BirthDateField form={form} />,
    genero: (
      <FormField
        control={form.control}
        name="genero"
        render={({ field: input }) => (
          <FormItem>
            <ChoiceList label={title} choices={GENDERS} value={input.value} onPick={input.onChange} isSelection />
            <FormMessage />
          </FormItem>
        )}
      />
    ),
    telefone: (
      <FormField
        control={form.control}
        name="telefone"
        render={({ field: input }) => (
          <FormItem>
            <FormLabel>{t('Telefone')}</FormLabel>
            <FormControl>
              <MaskedInput
                {...input}
                mask={isForeignPhone(profile.telefone) ? onlyDigits : maskBrazilianPhone}
                onValueChange={input.onChange}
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
    ),
  };

  return (
    <Form {...form}>
      <QuestionDialog
        title={title}
        description={hint}
        isDirty={form.formState.isDirty}
        isSaving={saveMutation.isPending}
        submitLabel={saveMutation.isPending ? t('Salvando...') : t('Salvar')}
        onSubmit={save}
        onClose={onClose}
      >
        <div data-autofocus className="[&_label]:sr-only">{inputs[field]}</div>
      </QuestionDialog>
    </Form>
  );
}
