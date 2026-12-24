import type { ReactNode } from 'react';
import type { FetchStatus } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { t } from '@/i18n/t';

export interface QuerySectionProps<T> {
  query: { data: T | undefined; isError: boolean; fetchStatus?: FetchStatus; refetch: () => unknown };
  errorMessage: string;
  children: (data: T) => ReactNode;
}

/**
 * Parte da tela que depende de uma consulta: carrega e falha sozinha. Se só a
 * atualização falhar, o que já estava na tela continua, com aviso.
 */
export function QuerySection<T>({ query, errorMessage, children }: QuerySectionProps<T>) {
  const { data, isError, fetchStatus, refetch } = query;

  if (data === undefined) {
    // Sem internet a consulta fica parada, sem acusar erro
    return isError || fetchStatus === 'paused' ? <ErrorState compact message={errorMessage} onRetry={() => refetch()} /> : <LoadingState />;
  }

  return (
    <>
      {isError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p className="min-w-[12rem] flex-1">{t('Não foi possível atualizar. O que aparece abaixo pode estar desatualizado.')}</p>
          <Button variant="outline" size="sm" className="bg-background" onClick={() => refetch()}>{t('Tentar novamente')}</Button>
        </div>
      )}
      {children(data)}
    </>
  );
}
