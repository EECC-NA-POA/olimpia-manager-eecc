import { CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { cn } from '@/lib/utils';

interface QueueNoticeProps {
  className?: string;
  /** Só o que pede ação: o resto já aparece em outro lugar da tela */
  onlyProblems?: boolean;
}

/** O que ainda não chegou ao sistema. Não aparece quando está tudo enviado. */
export function QueueNotice({ className, onlyProblems }: QueueNoticeProps) {
  const { waiting, refused, isOffline, isStored, retry } = useScoreQueue();
  const { currentEventId } = useAuth();
  const [first] = waiting;
  // Só o que a tela já leu: o aviso não faz consulta
  const { data: athletes } = useNumberedAthletes(currentEventId!, first?.modalityId, false);
  if (!first || (onlyProblems && !refused && isStored)) return null;

  const owner = waiting.length > 1 ? `${waiting.length} pessoas` : athletes?.find(({ id }) => id === first.athleteId)?.name ?? '1 pessoa';
  const Icon = refused ? TriangleAlert : isOffline ? CloudOff : Loader2;
  if (!refused && !isOffline && isStored) {
    return <p role="status" className={cn('flex items-center gap-2 text-sm', className)}><Icon className="h-4 w-4 shrink-0 animate-spin" />Enviando...</p>;
  }
  return (
    <div role="status" className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900', className)}>
      <Icon className="h-5 w-5 shrink-0" />
      <p className="min-w-[12rem] flex-1">
        As marcas de {owner} ainda não foram enviadas.{' '}
        {refused ?? (isOffline && 'Sem internet. ')}
        {isStored
          ? !refused && 'Elas estão guardadas neste celular e sobem sozinhas quando a internet voltar.'
          : ' Este celular não deixa guardar: não feche a página.'}
      </p>
      <Button type="button" variant="outline" size="sm" className="bg-background" onClick={retry}>Enviar agora</Button>
    </div>
  );
}
