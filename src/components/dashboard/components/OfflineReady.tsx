import { CircleCheck, CloudOff, Loader2 } from 'lucide-react';
import type { DownloadState } from '@/hooks/useDownload';
import { describeReadTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { bit, rich, t } from '@/i18n/t';

/** Se este celular aguenta o dia sem internet. A altura é sempre a mesma: o texto muda com o dedo já na lista de baixo. */
export function OfflineReady({ status, readAt }: DownloadState) {
  if (status === 'off') return null;
  const isReady = status === 'ready';
  const Icon = isReady ? CircleCheck : status === 'preparing' ? Loader2 : CloudOff;
  return (
    <p role="status" className="flex min-h-10 items-center gap-2 text-sm leading-5">
      <Icon aria-hidden className={cn('h-5 w-5 shrink-0', isReady ? 'text-primary' : 'text-muted-foreground', status === 'preparing' && 'animate-spin')} />
      <span>
        {isReady && <>{rich`${<b>{bit`Pronto para usar sem internet.`}</b>} Dados de ${describeReadTime(readAt!)}.`}</>}
        {status === 'preparing' && t('Preparando para usar sem internet...')}
        {status === 'missing' && t('Ainda não está pronto para usar sem internet. Fique com internet mais um pouco.')}
        {status === 'open' && t('Este celular não abre o site sem internet. Deixe esta página aberta.')}
      </span>
    </p>
  );
}
