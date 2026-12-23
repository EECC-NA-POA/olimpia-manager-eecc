import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { ZodType, ZodTypeDef } from 'zod';
import { useSessionDraft } from './useSessionDraft';
import { useUnsavedNotice } from './useUnsavedNotice';

interface DraftFormOptions<T extends FieldValues> {
  name: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  initialValues: DefaultValues<T>;
  /** Para quem sai sem terminar */
  notice: string;
}

/** Formulário que guarda o que foi respondido: sair da tela ou recarregar a página não perde nada */
export function useDraftForm<T extends FieldValues>({ name, schema, initialValues, notice }: DraftFormOptions<T>) {
  const [draft, setDraft] = useSessionDraft<DefaultValues<T> | null>(name, null);
  const [isRestored] = useState(draft !== null);
  const isDoneRef = useRef(false);

  const form = useForm<T>({ resolver: zodResolver(schema), shouldFocusError: false, defaultValues: draft ?? initialValues });
  const values = form.watch();
  const serialized = JSON.stringify(values);
  const isChanged = serialized !== JSON.stringify(initialValues);

  useEffect(() => {
    if (!isDoneRef.current) setDraft(isChanged ? (form.getValues() as DefaultValues<T>) : null);
    // `setDraft` é nova a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, isChanged]);
  useUnsavedNotice(() => isChanged && !isDoneRef.current, notice);

  /** Salvou ou desistiu */
  const dropDraft = () => {
    isDoneRef.current = true;
    setDraft(null);
    // Quem saiu enquanto gravava já tinha lido que faltava salvar
    toast.dismiss(notice);
  };

  return { form, values, isChanged, isRestored, dropDraft };
}
