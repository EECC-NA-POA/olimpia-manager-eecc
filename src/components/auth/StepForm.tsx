import { type FormEvent, type ReactNode, type Ref, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { type FieldValues, get, type Path, type UseFormReturn } from 'react-hook-form';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Progress } from '@/components/ui/progress';
import { DOUBLE_TAP_MS } from '@/hooks/useSingleTap';
import { cn } from '@/lib/utils';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { FormAlert } from './FormAlert';
import type { useFormSteps } from './hooks/useFormSteps';
import { t } from '@/i18n/t';

export interface FormStep<T extends FieldValues> {
  title: string;
  hint?: ReactNode;
  /** Campos conferidos ao tocar em "Continuar" */
  fields: Path<T>[];
  /** Campo que já abre com o teclado */
  focus?: Path<T>;
  /** O título já faz a pergunta: o nome do campo fica só para leitores de tela */
  hideLabels?: boolean;
  /** Não aparece no caminho normal: não se aplica, ou só se muda pela revisão */
  skip?: boolean;
  /** Só existe por causa da resposta destes outros passos: corrigindo um deles, passa por aqui também */
  follows?: number | number[];
  /** Responde com um toque na opção, sem "Continuar" */
  isChoice?: boolean;
  /** `answer` grava a opção tocada e já segue */
  content: ReactNode | ((answer: (apply: () => void) => void) => ReactNode);
}

interface StepFormProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  steps: FormStep<T>[];
  navigation: ReturnType<typeof useFormSteps>;
  /** No lugar do "Voltar", no primeiro passo */
  startLabel: ReactNode;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  /** Falha no envio que não é de um campo */
  error: string | null;
  onSubmit: (values: T) => Promise<void>;
}

/** Formulário com uma pergunta por tela. O passo atual vem de `useFormSteps`. */
function StepFormInner<T extends FieldValues>(
  { form, steps, navigation, startLabel, submitLabel, submittingLabel, isSubmitting, error, onSubmit }: StepFormProps<T>,
  ref: Ref<HTMLFormElement>
) {
  const { step, correctingFrom, goBack, goNext, correct, continueCorrection, finishCorrection } = navigation;
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownStepRef = useRef(step);
  const stepShownAtRef = useRef(0);
  useImperativeHandle(ref, () => formRef.current!);

  const current = steps[step];
  const isLastStep = step === steps.length - 1;
  const shownSteps = steps.filter(({ skip }) => !skip);
  const position = shownSteps.indexOf(current) + 1;

  // Antes de a tela aparecer: assim o teclado continua aberto de uma pergunta para a outra
  useLayoutEffect(() => {
    if (shownStepRef.current === step) return;
    shownStepRef.current = step;
    stepShownAtRef.current = Date.now();
    if (current.focus) form.setFocus(current.focus);
    else titleRef.current?.focus();
  }, [step, current.focus, form]);

  // Um toque duplo em "Continuar" não pode valer também para a pergunta seguinte
  const isDoubleTap = () => Date.now() - stepShownAtRef.current < DOUBLE_TAP_MS;

  const isAdvancingRef = useRef(false);
  const advance = async () => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    try {
      await checkAndGo();
    } finally {
      isAdvancingRef.current = false;
    }
  };

  const checkAndGo = async () => {
    if (!(await form.trigger(current.fields))) {
      scrollToFirstError(formRef.current);
    } else if (isLastStep) {
      await form.handleSubmit(onSubmit, errors => {
        correct(steps.findIndex(({ fields }) => fields.some(field => get(errors, field))));
      })();
    } else {
      const next = steps.findIndex(({ skip }, index) => index > step && !skip);
      if (correctingFrom === null) goNext(next);
      else if ([steps[next].follows].flat().includes(correctingFrom)) continueCorrection(next);
      else finishCorrection();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isDoubleTap()) void advance();
  };

  const [answered, setAnswered] = useState(0);
  const answer = (apply: () => void) => {
    if (isDoubleTap()) return;
    apply();
    setAnswered(count => count + 1);
  };
  // Depois de redesenhar: a resposta pode ter mudado quais são os próximos passos
  useEffect(() => {
    if (answered > 0) void advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);

  return (
    <Form {...form}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <div className="flex min-h-[var(--tap-min)] items-center justify-between">
            {step > 0 ? (
              <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={goBack} disabled={isSubmitting}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t('Voltar')}
              </Button>
            ) : startLabel}
            {shownSteps.length > 1 && (
              <span className="text-sm text-gray-700" aria-live="polite">
                {position > 0 ? t`Passo ${position} de ${shownSteps.length}` : t('Correção')}
              </span>
            )}
          </div>
          {shownSteps.length > 1 && <Progress value={((position || shownSteps.length) / shownSteps.length) * 100} className="h-2" aria-hidden />}
        </div>

        <div>
          <h2 ref={titleRef} tabIndex={-1} className="scroll-mt-20 font-display text-[1.75rem] font-semibold leading-tight text-gray-900 outline-none">
            {current.title}
          </h2>
          {current.hint && <div className="mt-1 text-sm text-gray-700">{current.hint}</div>}
        </div>

        {/* Todos os passos ficam montados: nada do que foi digitado se perde e as listas carregam antes da hora */}
        {steps.map(({ hideLabels, content }, index) => (
          <div key={index} hidden={index !== step}>
            <div className={cn("space-y-4", hideLabels && "[&_label]:sr-only")}>
              {typeof content === 'function' ? content(answer) : content}
            </div>
          </div>
        ))}

        {isLastStep && error && <FormAlert message={error} />}

        {!current.isChoice && (
          <Button type="submit" className="w-full text-base" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {!isLastStep ? t('Continuar') : isSubmitting ? submittingLabel : submitLabel}
          </Button>
        )}
      </form>
    </Form>
  );
}

export const StepForm = forwardRef(StepFormInner) as <T extends FieldValues>(
  props: StepFormProps<T> & { ref?: Ref<HTMLFormElement> }
) => ReturnType<typeof StepFormInner>;
