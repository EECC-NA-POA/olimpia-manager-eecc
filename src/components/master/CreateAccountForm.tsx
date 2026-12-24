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
import { t, tSaved } from '@/i18n/t';

const accountSchema = editProfileSchema.extend({
  tipo_documento: z.enum(['CPF', 'RG']),
  numero_documento: z.string(),
  email: z.string().trim().email(t('Confira o e-mail')),
  ddi: z.string().regex(/^\+\d{1,3}$/, t('Confira o código do país')),
  country: z.string(),
  state: z.string().min(1, t('Escolha o estado')),
  branchId: z.string().min(1, t('Escolha a sede')),
  cadastra_eventos: z.boolean(),
}).superRefine(({ tipo_documento, numero_documento }, context) => {
  const isValid = tipo_documento === 'CPF' ? isValidCpf(numero_documento) : onlyDigits(numero_documento).length >= 5;
  if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: ['numero_documento'], message: t`Confira o número do ${tipo_documento}` });
});

type AccountValues = z.infer<typeof accountSchema>;

const EMAIL_TAKEN = t('Já existe uma conta com este e-mail.');

const getCreationError = (error: any): string => {
  const kind = getAuthErrorKind(error);
  if (kind === 'user_exists' || (error?.code === '23505' && /email/.test(error.message))) return EMAIL_TAKEN;
  if (error?.code === '23505') return t('Já existe uma conta com este documento.');
  return kind === 'unknown' ? t`A conta não foi criada. ${getActionErrorDescription(error)}` : getAuthErrorMessage(error, '');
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
    notice: t('Falta criar a conta'),
  });

  const steps: FormStep<AccountValues>[] = [
    {
      title: t('Quem é a pessoa?'),
      fields: ['nome', 'data_nascimento'],
      focus: 'nome',
      content: (
        <>
          {isRestored && <DraftNotice onRestart={() => { dropDraft(); onRestart(); }} />}
          <FullNameField form={form} placeholder={t('Nome e sobrenome')} autoComplete="off" />
          <BirthDateField form={form} autoComplete="off" />
        </>
      ),
    },
    {
      title: t('Qual é o documento?'),
      fields: ['tipo_documento', 'numero_documento'],
      focus: 'numero_documento',
      content: <DocumentQuestion form={form} />,
    },
    {
      title: t('Qual é o gênero?'),
      fields: ['genero'],
      isChoice: true,
      content: answer => (
        <FormField
          control={form.control}
          name="genero"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                label={t('Gênero')}
                choices={[{ value: 'Feminino', label: t('Feminino') }, { value: 'Masculino', label: t('Masculino') }]}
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
      title: t('Como falar com a pessoa?'),
      hint: t('É com este e-mail que ela vai entrar no sistema.'),
      fields: ['email', 'ddi', 'telefone'],
      focus: 'email',
      content: (
        <>
          <TextField form={form} name="email" type="email" inputMode="email" autoCapitalize="none" label={t('E-mail')} placeholder={t('nome@exemplo.com')} />
          <PhoneInput form={form} />
        </>
      ),
    },
    {
      title: t('De qual sede?'),
      fields: ['state', 'branchId'],
      content: <LocationSelector form={form} isForOther />,
    },
    {
      title: t('A pessoa pode criar eventos?'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label={t('Pode criar eventos')}
          choices={[
            { value: 'no', label: t('Não'), hint: t('É assim para quase todo mundo.') },
            { value: 'yes', label: t('Sim'), hint: t('Aparece para ela o botão de criar evento.') },
          ]}
          value={values.cadastra_eventos ? 'yes' : 'no'}
          onPick={value => answer(() => form.setValue('cadastra_eventos', value === 'yes'))}
        />
      ),
    },
    {
      title: t('Está tudo certo?'),
      hint: t('A senha é criada pelo sistema e aparece na próxima tela.'),
      fields: [],
      content: (
        <AnswerReview
          disabled={isSaving}
          onCorrect={navigation.correct}
          items={[
            { label: t('Nome'), value: values.nome, step: 0 },
            { label: t('Nascimento'), value: formatReviewDate(values.data_nascimento), step: 0 },
            { label: tSaved(values.tipo_documento), value: values.numero_documento, step: 1 },
            { label: t('Gênero'), value: tSaved(values.genero), step: 2 },
            { label: t('E-mail'), value: values.email, step: 3 },
            { label: t('Telefone'), value: formatPhone(values.telefone), step: 3 },
            { label: t('Sede'), value: branches.find(({ id }) => id === values.branchId)?.nome, step: 4 },
            { label: t('Pode criar eventos'), value: values.cadastra_eventos ? t('Sim') : t('Não'), step: 5 },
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
      <DetailHeader title={t('Criar conta')} onBack={onLeave} isBackDisabled={isSaving} />
      {created ? <AccountCreated account={created} onCreateAnother={onRestart} onLeave={onLeave} /> : (
        <StepForm
          form={form}
          steps={steps}
          navigation={navigation}
          startLabel={<span className="text-sm text-gray-700">{t('Contas')}</span>}
          submitLabel={t('Criar a conta')}
          submittingLabel={t('Criando...')}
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
              <FormLabel>{t('CPF')}</FormLabel>
              <FormControl>
                <MaskedInput {...field} mask={maskCpf} onValueChange={field.onChange} placeholder="000.000.000-00" autoComplete="off" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : (
        <TextField form={form} name="numero_documento" label="RG" maxLength={11} description={t('Só os números, sem pontos.')} />
      )}
      <Button type="button" variant="link" className="px-0" onClick={changeType}>
        {isCpf ? t('A pessoa não tem CPF: usar o RG') : t('Usar o CPF')}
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
  const access = t`E-mail: ${email}\nSenha: ${password}`;
  const message = t`Olá, ${name.split(' ')[0]}! A sua conta no Olímpia Manager foi criada.\nEntre em ${window.location.origin}/login\n${access}`;

  return (
    <div className="space-y-5">
      <DoneTitle title={t('Conta criada')}><p className="break-words text-lg">{name}</p></DoneTitle>
      <dl className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <dt className="text-sm text-muted-foreground">{t('E-mail')}</dt>
          <dd className="select-all text-lg font-semibold"><EmailText text={email} /></dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t('Senha')}</dt>
          <dd className="select-all break-all font-mono text-2xl font-semibold">{password}</dd>
        </div>
      </dl>
      <p className="text-base font-medium text-olimpics-orange-strong">{t('Anote agora: a senha não aparece de novo.')}</p>
      <div className="grid gap-3">
        <Button asChild size="lg" className="text-base">
          <a href={getWhatsAppUrl(phone, message)} target="_blank" rel="noopener noreferrer"><MessageCircle />{t('Enviar no WhatsApp')}</a>
        </Button>
        <CopyButton text={message} variant="outline" size="lg" className="text-base">{t('Copiar os dados')}</CopyButton>
        <Button variant="outline" size="lg" className="text-base" onClick={onCreateAnother}>{t('Criar outra conta')}</Button>
        <Button variant="ghost" size="lg" className="text-base" onClick={onLeave}>{t('Voltar para as contas')}</Button>
      </div>
    </div>
  );
}
