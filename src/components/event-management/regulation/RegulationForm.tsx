import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { TextField } from '@/components/events/eventQuestions';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DoneTitle } from '@/components/ui/done-title';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { useSessionDraft } from '@/hooks/useSessionDraft';
import { useUnsavedNotice } from '@/hooks/useUnsavedNotice';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import type { EventRegulation } from '@/lib/types/database';
import { refreshRegulations, saveRegulation } from './regulationApi';
import { RichTextEditor } from './RichTextEditor';

/** Endereço colado sem o começo também vale */
const toUrl = (text: string) => {
  const trimmed = text.trim();
  return !trimmed || /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const regulationSchema = z.object({
  format: z.enum(['link', 'text', 'both']).nullable(),
  regulamento_link: z.string(),
  regulamento_texto: z.string(),
  titulo: z.string().trim().min(3, 'Escreva o nome do regulamento'),
  versao: z.string().trim().min(1, 'Escreva a versão'),
  isPublished: z.enum(['yes', 'no']).nullable(),
}).superRefine((values, context) => {
  const check = (isValid: boolean, path: keyof RegulationValues, message: string) => {
    if (!isValid) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  };
  check(!!values.format, 'format', 'Escolha uma opção');
  check(values.format === 'text' || /^https?:\/\/[^\s/]+\.\S+$/i.test(toUrl(values.regulamento_link)), 'regulamento_link', 'Cole o link do arquivo');
  check(values.format === 'link' || !!values.regulamento_texto, 'regulamento_texto', 'Escreva o texto do regulamento');
  check(!!values.isPublished, 'isPublished', 'Escolha uma opção');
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
  const [draft, setDraft] = useSessionDraft<RegulationValues | null>(`regulamento-${regulation?.id ?? eventId}`, null);
  const navigation = useFormSteps();
  const [isSaving, setIsSaving] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDoneRef = useRef(false);

  const initialValues = getInitialValues(regulation);
  const form = useForm<RegulationValues>({
    resolver: zodResolver(regulationSchema),
    shouldFocusError: false,
    defaultValues: draft ?? initialValues,
  });
  const values = form.watch();
  const serialized = JSON.stringify(values);
  const isChanged = serialized !== JSON.stringify(initialValues);

  useEffect(() => {
    if (!isDoneRef.current) setDraft(isChanged ? JSON.parse(serialized) : null);
    // `setDraft` é nova a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, isChanged]);
  useUnsavedNotice(() => isChanged && !isDoneRef.current, 'Falta salvar o regulamento');

  const dropDraft = () => {
    isDoneRef.current = true;
    setDraft(null);
  };
  const leave = () => { dropDraft(); onLeave(); };

  const hasLink = values.format === 'link' || values.format === 'both';
  const hasText = values.format === 'text' || values.format === 'both';

  const steps: FormStep<RegulationValues>[] = [
    {
      title: 'Como é o regulamento?',
      fields: ['format'],
      isChoice: true,
      content: answer => (
        <FormField
          control={form.control}
          name="format"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                label="Como é o regulamento"
                choices={[
                  { value: 'link', label: 'Tenho um arquivo ou link', hint: 'PDF, Google Drive ou uma página' },
                  { value: 'text', label: 'Vou escrever aqui' },
                  ...(regulation?.regulamento_link && regulation.regulamento_texto
                    ? [{ value: 'both' as const, label: 'Os dois', hint: 'Um link e um texto' }] : []),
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
      title: 'Qual é o link?',
      hint: 'No Google Drive, deixe o arquivo aberto para "qualquer pessoa com o link".',
      fields: ['regulamento_link'],
      focus: 'regulamento_link',
      hideLabels: true,
      skip: !hasLink,
      follows: 0,
      content: (
        <>
          <TextField form={form} name="regulamento_link" label="Link do arquivo" type="url" inputMode="url" placeholder="https://" />
          {/\S\.\S/.test(values.regulamento_link) && (
            <Button asChild variant="outline" className="w-full">
              <a href={toUrl(values.regulamento_link)} target="_blank" rel="noopener noreferrer"><ExternalLink />Abrir para conferir</a>
            </Button>
          )}
        </>
      ),
    },
    {
      title: 'Escreva o regulamento',
      fields: ['regulamento_texto'],
      skip: !hasText,
      follows: 0,
      content: hasText && (
        <FormField
          control={form.control}
          name="regulamento_texto"
          render={({ field }) => (
            <FormItem>
              <RichTextEditor label="Texto do regulamento" value={field.value} onChange={field.onChange} />
              <FormMessage />
            </FormItem>
          )}
        />
      ),
    },
    {
      title: 'Qual é o nome?',
      hint: 'É o que o atleta lê no alto do regulamento.',
      fields: ['titulo', 'versao'],
      focus: 'titulo',
      content: (
        <>
          <TextField form={form} name="titulo" label="Nome" />
          <TextField form={form} name="versao" label="Versão" />
        </>
      ),
    },
    {
      title: 'Já pode aparecer para os atletas?',
      fields: ['isPublished'],
      content: (
        <FormField
          control={form.control}
          name="isPublished"
          render={({ field }) => (
            <FormItem>
              <ChoiceList
                isSelection
                label="Pode aparecer para os atletas"
                choices={[
                  { value: 'yes', label: 'Sim', hint: shownTitle ? `Entra no lugar de "${shownTitle}"` : undefined },
                  { value: 'no', label: 'Ainda não', hint: 'Fica guardado, só a organização vê' },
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
      setError(`O regulamento não foi salvo. ${getActionErrorDescription(saveError)}`);
    } finally {
      setIsSaving(false);
      refreshRegulations(queryClient, eventId);
    }
  };

  if (isSaved) {
    const isPublished = values.isPublished === 'yes';
    return (
      <div className="space-y-6 py-4">
        <DoneTitle title={isPublished ? 'Regulamento no ar' : 'Regulamento guardado'}>
          <p className="break-words text-lg">{values.titulo}</p>
          <p className="text-base">{isPublished ? 'Os atletas já podem ler.' : 'Só a organização vê. Publique quando quiser.'}</p>
        </DoneTitle>
        <div className="grid gap-3">
          {isPublished && (
            <Button asChild size="lg" className="text-base"><Link to="/regulamento">Ver como o atleta vê</Link></Button>
          )}
          <Button variant={isPublished ? 'outline' : 'default'} size="lg" className="text-base" onClick={onLeave}>Voltar para a lista</Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <StepForm
        form={form}
        steps={steps}
        navigation={navigation}
        startLabel={(
          <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={() => isChanged ? setIsLeaving(true) : leave()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        )}
        submitLabel="Salvar o regulamento"
        submittingLabel="Salvando..."
        isSubmitting={isSaving}
        error={error}
        onSubmit={onSubmit}
      />
      {isLeaving && (
        <ConfirmDialog
          title="Sair sem salvar?"
          description="O que você escreveu será perdido."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar escrevendo"
          destructive
          onConfirm={leave}
          onClose={() => setIsLeaving(false)}
        />
      )}
    </>
  );
}
