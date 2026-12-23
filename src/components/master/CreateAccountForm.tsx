import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { AnswerReview, formatReviewDate } from '@/components/auth/AnswerReview';
import { BirthDateField } from '@/components/auth/form-sections/personal-info/BirthDateField';
import { FullNameField } from '@/components/auth/form-sections/personal-info/FullNameField';
import { LocationSelector } from '@/components/auth/form-sections/location/LocationSelector';
import { PhoneInput } from '@/components/auth/form-sections/phone/PhoneInput';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { editProfileSchema } from '@/components/auth/types/form-types';
import { formatBirthDate } from '@/components/auth/utils/registrationUtils';
import { CopyButton } from '@/components/CopyButton';
import { TextField } from '@/components/events/eventQuestions';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { DoneTitle } from '@/components/ui/done-title';
import { DraftNotice } from '@/components/ui/draft-notice';
import { EmailText } from '@/components/ui/email-text';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { MaskedInput } from '@/components/ui/masked-input';
import { useAuth } from '@/contexts/AuthContext';
import { useDraftForm } from '@/hooks/useDraftForm';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { getAuthErrorKind, getAuthErrorMessage } from '@/lib/auth/authErrors';
import { formatPhone, isValidCpf, maskCpf, onlyDigits } from '@/lib/masks';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { createAccount, generatePassword } from '@/services/userManagementService';

const accountSchema = editProfileSchema.extend({
  tipo_documento: z.enum(['CPF', 'RG']),
  numero_documento: z.string(),
  email: z.string().trim().email('Confira o e-mail'),
  ddi: z.string().regex(/^\+\d{1,3}$/, 'Confira o código do país'),
  country: z.string(),
  state: z.string().min(1, 'Escolha o estado'),
  branchId: z.string().min(1, 'Escolha a sede'),
  cadastra_eventos: z.boolean(),
}).superRefine(({ tipo_documento, numero_documento }, context) => {
  const isValid = tipo_documento === 'CPF' ? isValidCpf(numero_documento) : onlyDigits(numero_documento).length >= 5;
  if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_documento'], message: `Confira o número do ${tipo_documento}` });
});

type AccountValues = z.infer<typeof accountSchema>;

const EMAIL_TAKEN = 'Já existe uma conta com este e-mail.';

const getCreationError = (error: any): string => {
  const kind = getAuthErrorKind(error);
  if (kind === 'user_exists' || (error?.code === '23505' && /email/.test(error.message))) return EMAIL_TAKEN;
  if (error?.code === '23505') return 'Já existe uma conta com este documento.';
  return kind === 'unknown' ? `A conta não foi criada. ${getActionErrorDescription(error)}` : getAuthErrorMessage(error, '');
};

interface CreatedAccount {
  name: string;
  email: string;
  password: string;
  phone: string;
}

interface CreateAccountFormProps {
  onLeave: () => void;
  onRestart: () => void;
}

/** Conta para outra pessoa, com uma pergunta por tela */
export function CreateAccountForm({ onLeave, onRestart }: CreateAccountFormProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigation = useFormSteps();
  const { data: branches = [] } = usePublicBranches();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedAccount | null>(null);

  const { form, values, isRestored, dropDraft } = useDraftForm({
    name: 'conta',
    schema: accountSchema,
    initialValues: {
      nome: '', data_nascimento: undefined, tipo_documento: 'CPF', numero_documento: '', genero: '', email: '',
      ddi: '+55', telefone: '', country: 'Brasil', state: '', branchId: '', cadastra_eventos: false,
    },
    notice: 'Falta criar a conta',
  });

  const steps: FormStep<AccountValues>[] = [
    {
      title: 'Quem é a pessoa?',
      fields: ['nome', 'data_nascimento'],
      focus: 'nome',
      content: (
        <>
          {isRestored && <DraftNotice onRestart={() => { dropDraft(); onRestart(); }} />}
          <FullNameField form={form} placeholder="Nome e sobrenome" autoComplete="off" />
          <BirthDateField form={form} autoComplete="off" />
        </>
      ),
    },
    {
      title: 'Qual é o documento?',
      fields: ['tipo_documento', 'numero_documento'],
      focus: 'numero_documento',
      content: <DocumentQuestion form={form} />,
    },
    {
      title: 'Qual é o gênero?',
      fields: ['genero'],
      isChoice: true,
      content: answer => (
        <FormField
          control={form.control}
          name="genero"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                label="Gênero"
                choices={[{ value: 'Feminino', label: 'Feminino' }, { value: 'Masculino', label: 'Masculino' }]}
                value={field.value}
                onPick={value => answer(() => field.onChange(value))}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      ),
    },
    {
      title: 'Como falar com a pessoa?',
      hint: 'É com este e-mail que ela vai entrar no sistema.',
      fields: ['email', 'ddi', 'telefone'],
      focus: 'email',
      content: (
        <>
          <TextField form={form} name="email" type="email" inputMode="email" autoCapitalize="none" label="E-mail" placeholder="nome@exemplo.com" />
          <PhoneInput form={form} />
        </>
      ),
    },
    {
      title: 'De qual sede?',
      fields: ['state', 'branchId'],
      content: <LocationSelector form={form} isForOther />,
    },
    {
      title: 'A pessoa pode criar eventos?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label="Pode criar eventos"
          choices={[
            { value: 'no', label: 'Não', hint: 'É assim para quase todo mundo.' },
            { value: 'yes', label: 'Sim', hint: 'Aparece para ela o botão de criar evento.' },
          ]}
          value={values.cadastra_eventos ? 'yes' : 'no'}
          onPick={value => answer(() => form.setValue('cadastra_eventos', value === 'yes'))}
        />
      ),
    },
    {
      title: 'Está tudo certo?',
      hint: 'A senha é criada pelo sistema e aparece na próxima tela.',
      fields: [],
      content: (
        <AnswerReview
          disabled={isSaving}
          onCorrect={navigation.correct}
          items={[
            { label: 'Nome', value: values.nome, step: 0 },
            { label: 'Nascimento', value: formatReviewDate(values.data_nascimento), step: 0 },
            { label: values.tipo_documento, value: values.numero_documento, step: 1 },
            { label: 'Gênero', value: values.genero, step: 2 },
            { label: 'E-mail', value: values.email, step: 3 },
            { label: 'Telefone', value: formatPhone(values.telefone), step: 3 },
            { label: 'Sede', value: branches.find(({ id }) => id === values.branchId)?.nome, step: 4 },
            { label: 'Pode criar eventos', value: values.cadastra_eventos ? 'Sim' : 'Não', step: 5 },
          ]}
        />
      ),
    },
  ];

  const onSubmit = async (data: AccountValues) => {
    setError(null);
    setIsSaving(true);
    const password = generatePassword();
    const name = data.nome.trim().replace(/\s+/g, ' ');
    const email = data.email.toLowerCase();
    try {
      await createAccount({
        nome_completo: name,
        telefone: onlyDigits(data.telefone),
        ddi: data.ddi,
        tipo_documento: data.tipo_documento,
        numero_documento: data.tipo_documento === 'CPF' ? onlyDigits(data.numero_documento) : data.numero_documento.trim(),
        genero: data.genero,
        data_nascimento: formatBirthDate(data.data_nascimento)!,
        estado: data.state,
        pais: data.country,
        filial_id: data.branchId,
        email,
        cadastra_eventos: data.cadastra_eventos,
      }, password, user!.id);
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      dropDraft();
      navigation.rewind();
      setCreated({ name, email, password, phone: `${data.ddi}${onlyDigits(data.telefone)}` });
    } catch (creationError) {
      // Só o código: o detalhe do banco pode trazer o e-mail ou o CPF da pessoa
      console.error('Conta não criada:', (creationError as { code?: string }).code);
      setError(getCreationError(creationError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <DetailHeader title="Criar conta" onBack={onLeave} isBackDisabled={isSaving} />
      {created ? <AccountCreated account={created} onCreateAnother={onRestart} onLeave={onLeave} /> : (
        <StepForm
          form={form}
          steps={steps}
          navigation={navigation}
          startLabel={<span className="text-sm text-gray-700">Contas</span>}
          submitLabel="Criar a conta"
          submittingLabel="Criando..."
          isSubmitting={isSaving}
          error={error}
          onSubmit={onSubmit}
        />
      )}
    </>
  );
}

function DocumentQuestion({ form }: { form: UseFormReturn<AccountValues> }) {
  const isCpf = form.watch('tipo_documento') === 'CPF';

  const changeType = () => {
    form.setValue('tipo_documento', isCpf ? 'RG' : 'CPF');
    form.setValue('numero_documento', '');
    form.clearErrors('numero_documento');
  };

  return (
    <div className="space-y-1">
      {isCpf ? (
        <FormField
          control={form.control}
          name="numero_documento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>CPF</FormLabel>
              <FormControl>
                <MaskedInput {...field} mask={maskCpf} onValueChange={field.onChange} placeholder="000.000.000-00" autoComplete="off" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : (
        <TextField form={form} name="numero_documento" label="RG" maxLength={11} description="Só os números, sem pontos." />
      )}
      <Button type="button" variant="link" className="px-0" onClick={changeType}>
        {isCpf ? 'A pessoa não tem CPF: usar o RG' : 'Usar o CPF'}
      </Button>
    </div>
  );
}

interface AccountCreatedProps {
  account: CreatedAccount;
  onCreateAnother: () => void;
  onLeave: () => void;
}

function AccountCreated({ account: { name, email, password, phone }, onCreateAnother, onLeave }: AccountCreatedProps) {
  const access = `E-mail: ${email}\nSenha: ${password}`;
  const message = `Olá, ${name.split(' ')[0]}! A sua conta no Olímpia Manager foi criada.\nEntre em ${window.location.origin}/login\n${access}`;

  return (
    <div className="space-y-5">
      <DoneTitle title="Conta criada"><p className="break-words text-lg">{name}</p></DoneTitle>
      <dl className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <dt className="text-sm text-muted-foreground">E-mail</dt>
          <dd className="select-all text-lg font-semibold"><EmailText text={email} /></dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Senha</dt>
          <dd className="select-all break-all font-mono text-2xl font-semibold">{password}</dd>
        </div>
      </dl>
      <p className="text-base font-medium text-olimpics-orange-strong">Anote agora: a senha não aparece de novo.</p>
      <div className="grid gap-3">
        <Button asChild size="lg" className="text-base">
          <a href={getWhatsAppUrl(phone, message)} target="_blank" rel="noopener noreferrer"><MessageCircle />Enviar no WhatsApp</a>
        </Button>
        <CopyButton text={message} variant="outline" size="lg" className="text-base">Copiar os dados</CopyButton>
        <Button variant="outline" size="lg" className="text-base" onClick={onCreateAnother}>Criar outra conta</Button>
        <Button variant="ghost" size="lg" className="text-base" onClick={onLeave}>Voltar para as contas</Button>
      </div>
    </div>
  );
}
