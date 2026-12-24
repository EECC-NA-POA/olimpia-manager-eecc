import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { TextField } from '@/components/events/eventQuestions';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DoneTitle } from '@/components/ui/done-title';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { useDraftForm } from '@/hooks/useDraftForm';
import { ActionError, getActionErrorDescription } from '@/lib/api/actionErrors';
import type { EventRegulation } from '@/lib/types/database';
import { refreshRegulations, saveRegulation } from './regulationApi';
import { RichTextEditor } from './RichTextEditor';
import { bit, t } from '@/i18n/t';

/** Endereço colado sem o começo também vale */
const toUrl = (text: string) => {
  const trimmed = text.trim();
  return !trimmed || /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const regulationSchema = z.object({
  format: z.enum(['link', 'text', 'both']).nullable(),
  regulamento_link: z.string(),
  regulamento_texto: z.string(),
  titulo: z.string().trim().min(3, t('Escreva o nome do regulamento')),
  versao: z.string().trim().min(1, t('Escreva a versão')),
  isPublished: z.enum(['yes', 'no']).nullable(),
}).superRefine((values, context) => {
  const check = (isValid: boolean, path: keyof RegulationValues, message: string) => {
    if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  };
  check(!!values.format, 'format', t('Escolha uma opção'));
  check(values.format === 'text' || /^https?:\/\/[^\s/]+\.\S+$/i.test(toUrl(values.regulamento_link)), 'regulamento_link', t('Cole o link do arquivo'));
  check(values.format === 'link' || !!values.regulamento_texto, 'regulamento_texto', t('Escreva o texto do regulamento'));
  check(!!values.isPublished, 'isPublished', t('Escolha uma opção'));
});

type RegulationValues = z.infer<typeof regulationSchema>;

function getInitialValues(regulation: EventRegulation | null): RegulationValues {
  const { regulamento_link: link, regulamento_texto: text } = regulation ?? {};
  return {
    format: link && text ? 'both' : link ? 'link' : text ? 'text' : null,
    regulamento_link: link ?? '',
    regulamento_texto: text ?? '',
    titulo: regulation?.titulo ?? 'Regulamento',
    versao: regulation?.versao ?? '1.0',
    isPublished: regulation ? (regulation.is_ativo ? 'yes' : 'no') : null,
  };
}

interface RegulationFormProps {
  eventId: string;
  userId: string;
  /** Nulo para um regulamento novo */
  regulation: EventRegulation | null;
  /** O que o atleta vê hoje, quando não é este */
  shownTitle?: string;
  onLeave: () => void;
}

/** Colocar ou mudar o regulamento, uma pergunta por tela */
export function RegulationForm({ eventId, userId, regulation, shownTitle, onLeave }: RegulationFormProps) {
  const queryClient = useQueryClient();
  const { form, values, isChanged, dropDraft } = useDraftForm({
    name: `regulamento-${regulation?.id ?? eventId}`,
    schema: regulationSchema,
    initialValues: getInitialValues(regulation),
    notice: t('Falta salvar o regulamento'),
  });
  const navigation = useFormSteps();
  const [isSaving, setIsSaving] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leave = () => { dropDraft(); onLeave(); };

  const hasLink = values.format === 'link' || values.format === 'both';
  const hasText = values.format === 'text' || values.format === 'both';

  const steps: FormStep<RegulationValues>[] = [
    {
      title: t('Como é o regulamento?'),
      fields: ['format'],
      isChoice: true,
      content: answer => (
        <FormField
          control={form.control}
          name="format"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                label={t('Como é o regulamento')}
                choices={[
                  { value: 'link', label: t('Tenho um arquivo ou link'), hint: t('PDF, Google Drive ou uma página') },
                  { value: 'text', label: t('Vou escrever aqui') },
                  ...(regulation?.regulamento_link && regulation.regulamento_texto
                    ? [{ value: 'both' as const, label: t('Os dois'), hint: t('Um link e um texto') }] : []),
                ]}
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
      title: t('Qual é o link?'),
      hint: t('No Google Drive, deixe o arquivo aberto para "qualquer pessoa com o link".'),
      fields: ['regulamento_link'],
      focus: 'regulamento_link',
      hideLabels: true,
      skip: !hasLink,
      follows: 0,
      content: (
        <>
          <TextField form={form} name="regulamento_link" label={t('Link do arquivo')} type="url" inputMode="url" placeholder="https://" />
          {/\S\.\S/.test(values.regulamento_link) && (
            <Button asChild variant="outline" className="w-full">
              <a href={toUrl(values.regulamento_link)} target="_blank" rel="noopener noreferrer"><ExternalLink />{t('Abrir para conferir')}</a>
            </Button>
          )}
        </>
      ),
    },
    {
      title: t('Escreva o regulamento'),
      fields: ['regulamento_texto'],
      skip: !hasText,
      follows: 0,
      content: hasText && (
        <FormField
          control={form.control}
          name="regulamento_texto"
          render={({ field }) => (
            <FormItem>
              <RichTextEditor label={t('Texto do regulamento')} value={field.value} onChange={field.onChange} />
              <FormMessage />
            </FormItem>
          )}
        />
      ),
    },
    {
      title: t('Qual é o nome?'),
      hint: t('É o que o atleta lê no alto do regulamento.'),
      fields: ['titulo', 'versao'],
      focus: 'titulo',
      content: (
        <>
          <TextField form={form} name="titulo" label={t('Nome')} />
          <TextField form={form} name="versao" label={t('Versão')} />
        </>
      ),
    },
    {
      title: t('Já pode aparecer para os atletas?'),
      fields: ['isPublished'],
      content: (
        <FormField
          control={form.control}
          name="isPublished"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                isSelection
                label={t('Pode aparecer para os atletas')}
                choices={[
                  { value: 'yes', label: t('Sim'), hint: shownTitle ? t`Entra no lugar de "${shownTitle}"` : undefined },
                  { value: 'no', label: t('Ainda não'), hint: t('Fica guardado, só a organização vê') },
                ]}
                value={field.value}
                onPick={value => { field.onChange(value); form.clearErrors('isPublished'); }}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      ),
    },
  ];

  const onSubmit = async (data: RegulationValues) => {
    setError(null);
    setIsSaving(true);
    try {
      await saveRegulation(eventId, userId, regulation, {
        titulo: data.titulo.trim(),
        versao: data.versao.trim(),
        regulamento_texto: hasText ? data.regulamento_texto : '',
        regulamento_link: hasLink ? toUrl(data.regulamento_link) : null,
      }, data.isPublished === 'yes');
      dropDraft();
      navigation.rewind();
      setIsSaved(true);
    } catch (saveError) {
      console.error('Regulamento não salvo:', saveError);
      setError(t`${saveError instanceof ActionError ? bit`` : bit`O regulamento não foi salvo. `}${getActionErrorDescription(saveError)}`);
    } finally {
      setIsSaving(false);
      refreshRegulations(queryClient, eventId);
    }
  };

  return (
    <>
      <DetailHeader
        title={regulation?.titulo ?? t('Novo regulamento')}
        onBack={() => isChanged && !isSaved ? setIsLeaving(true) : leave()}
        isBackDisabled={isSaving}
      />
      {isSaved ? <RegulationSaved title={values.titulo} isPublished={values.isPublished === 'yes'} onLeave={onLeave} /> : (
        <StepForm
          form={form}
          steps={steps}
          navigation={navigation}
          startLabel={<span className="text-sm text-gray-700">{t('Regulamento')}</span>}
          submitLabel={t('Salvar o regulamento')}
          submittingLabel={t('Salvando...')}
          isSubmitting={isSaving}
          error={error}
          onSubmit={onSubmit}
        />
      )}
      {isLeaving && (
        <ConfirmDialog
          title={t('Sair sem salvar?')}
          description={t('O que você escreveu será perdido.')}
          confirmLabel={t('Sair sem salvar')}
          cancelLabel={t('Continuar escrevendo')}
          destructive
          onConfirm={leave}
          onClose={() => setIsLeaving(false)}
        />
      )}
    </>
  );
}

function RegulationSaved({ title, isPublished, onLeave }: { title: string; isPublished: boolean; onLeave: () => void }) {
  return (
    <div className="space-y-6 py-4">
      <DoneTitle title={isPublished ? t('Regulamento no ar') : t('Regulamento guardado')}>
        <p className="break-words text-lg">{title}</p>
        <p className="text-base">{isPublished ? t('Os atletas já podem ler.') : t('Só a organização vê. Publique quando quiser.')}</p>
      </DoneTitle>
      <div className="grid gap-3">
        {isPublished && (
          <Button asChild size="lg" className="text-base"><Link to="/regulamento">{t('Ver como o atleta vê')}</Link></Button>
        )}
        <Button variant={isPublished ? 'outline' : 'default'} size="lg" className="text-base" onClick={onLeave}>{t('Voltar para a lista')}</Button>
      </div>
    </div>
  );
}
