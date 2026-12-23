import { useState } from 'react';
import { CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import { DetailActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { readGameKeys } from '@/lib/gameKeys';
import type { QueuedScore } from '@/lib/scoreQueue';
import { cn } from '@/lib/utils';
import { isBlind } from '@/lib/votes';

interface QueueNoticeProps {
  className?: string;
  /** Só o que pede ação: o resto já aparece em outro lugar da tela */
  onlyProblems?: boolean;
  /** "Enviando..." dura um segundo: na barra do alto ele não empurra os botões da tela */
  isInBar?: boolean;
}

/** Um jogo sobe em um pedido por atleta das duas equipes: para o juiz é um só. Quem só ganhou o lugar no mata-mata não é jogo a mais. */
const countGames = (waiting: QueuedScore[]) => new Set(waiting.flatMap(({ modalityId, changes }) =>
  [...readGameKeys(changes)].filter(([, fields]) => 'placar' in fields).map(([number]) => `${modalityId}:${number}`))).size;

/** O que ainda não chegou ao sistema. Não aparece quando está tudo enviado. */
export function QueueNotice({ className, onlyProblems, isInBar }: QueueNoticeProps) {
  const { waiting, refused, isOffline, isStored, retry, discard, getRefusal } = useScoreQueue();
  const [isGivingUp, setIsGivingUp] = useState(false);
  const { currentEventId } = useAuth();
  const [first] = waiting;
  // Só o que a tela já leu: o aviso não faz consulta
  const { data: athletes } = useNumberedAthletes(currentEventId!, first?.modalityId, false);
  if (!first || (onlyProblems && !refused && isStored)) return null;

  const games = countGames(waiting);
  // O jurado que só pode ver o número do trabalho leria aqui de quem ele é
  const owner = waiting.length > 1 ? `${waiting.length} pessoas` : isBlind(first.fields) ? '1 trabalho' : athletes?.find(({ id }) => id === first.athleteId)?.name ?? '1 pessoa';
  const Icon = refused ? TriangleAlert : isOffline ? CloudOff : Loader2;
  if (!refused && !isOffline && isStored) {
    const sending = <p role="status" className={cn('flex items-center gap-2 text-sm', className)}><Icon className="h-4 w-4 shrink-0 animate-spin" />Enviando...</p>;
    return isInBar ? <DetailActions>{sending}</DetailActions> : sending;
  }
  return (
    <div role="status" className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900', className)}>
      <Icon className="h-5 w-5 shrink-0" />
      <p className="min-w-[12rem] flex-1">
        {games === 1 ? '1 resultado ainda não foi enviado.' : games > 1 ? `${games} resultados ainda não foram enviados.` : `As marcas de ${owner} ainda não foram enviadas.`}{' '}
        {refused ?? (isOffline && 'Sem internet. ')}
        {isStored
          ? !refused && 'Está tudo guardado neste celular e sobe sozinho quando a internet voltar.'
          : ' Este celular não deixa guardar: não feche a página.'}
      </p>
      <Button type="button" variant="outline" size="sm" className="bg-background" onClick={retry}>Enviar agora</Button>
      {/* Só com a tela de lançar fechada: nela, o que foi descartado continuaria aparecendo como a última marca */}
      {isInBar && refused && <Button type="button" variant="ghost" size="sm" className="underline" onClick={() => setIsGivingUp(true)}>Descartar</Button>}
      {isGivingUp && (
        <ConfirmDialog
          title="Descartar o que o sistema não aceitou?"
          description="Some deste celular, e não dá para recuperar. O que já foi enviado continua no sistema."
          confirmLabel="Descartar"
          destructive
          onConfirm={() => {
            waiting.filter(({ modalityId, athleteId }) => getRefusal(modalityId, athleteId)).forEach(({ modalityId, athleteId }) => discard(modalityId, athleteId));
            setIsGivingUp(false);
          }}
          onClose={() => setIsGivingUp(false)}
        />
      )}
    </div>
  );
}
