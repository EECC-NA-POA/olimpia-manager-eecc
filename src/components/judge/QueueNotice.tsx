import { useQueryClient } from '@tanstack/react-query';
import { CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import { DetailActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { readGameKeys } from '@/lib/gameKeys';
import { describeOwner } from '@/lib/queueText';
import { countPeople, type QueuedScore } from '@/lib/scoreQueue';
import { cn } from '@/lib/utils';
import { isBlind } from '@/lib/votes';
import { ShiftMark } from './noticeShift';
import { WaitingList } from './WaitingList';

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

/** A partir daqui o envio demora o bastante para valer dizer quanto falta */
const MANY = 8;
const formatHour = (at: number) => new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** O que ainda não chegou ao sistema. Não aparece quando está tudo enviado, a não ser depois de um tempo sem internet. */
export function QueueNotice({ className, onlyProblems, isInBar }: QueueNoticeProps) {
  const { waiting, refused, notices, isOffline, isServerDown, isStored, doneAt, retry } = useScoreQueue();
  const list = useUrlPanel('fila');
  const { currentEventId } = useAuth();
  const [first] = waiting;
  const queryClient = useQueryClient();
  // Só para o nome aparecer quando a tela o ler: o aviso não faz consulta
  useNumberedAthletes(currentEventId!, first?.modalityId, false);
  const changed = isInBar && notices.changedModalities.map(modalityId => <ChangedNotice key={modalityId} modalityId={modalityId} />);
  // Fica aberta quando a última some: fechada sozinha, abriria de novo com a próxima marca
  const openList = isInBar && list.value === 'lista' && <WaitingList eventId={currentEventId!} onClose={list.close} />;
  if (!first) {
    return (
      <>
        {changed}
        {openList}
        {isInBar && doneAt && <DetailActions><p role="status" className="text-sm">Tudo enviado, {formatHour(doneAt)}.</p></DetailActions>}
      </>
    );
  }
  if (onlyProblems && !refused && isStored) return null;

  const people = countPeople(waiting);
  const isStuck = isOffline || isServerDown;
  const Icon = refused ? TriangleAlert : isStuck ? CloudOff : Loader2;
  if (!refused && !isStuck && isStored) {
    const sending = (
      <p role="status" className={cn('flex items-center gap-2 text-sm', className)}>
        <Icon className="h-4 w-4 shrink-0 animate-spin" />
        {people > MANY ? `Enviando, faltam ${people} pessoas.` : 'Enviando...'}
      </p>
    );
    return <>{changed}{openList}{isInBar ? <DetailActions>{sending}</DetailActions> : sending}</>;
  }

  const games = countGames(waiting);
  const { name, model } = describeOwner(queryClient, currentEventId!, first);
  const owner = people > 1 ? `${people} pessoas` : name ?? (model && isBlind(model.fields) ? '1 trabalho' : '1 pessoa');
  const what = games === 1 ? '1 resultado ainda não foi enviado.' : games > 1 ? `${games} resultados ainda não foram enviados.`
    : waiting.every(({ confirmed }) => confirmed) ? `A conferência de ${owner} ainda não foi enviada.` : `As marcas de ${owner} ainda não foram enviadas.`;
  /** O que espera uma resposta não sobe com um toque aqui */
  const canSend = waiting.some(({ id }) => (notices.refusals[id]?.type ?? 'refused') === 'refused');
  const reasons = [...new Set(Object.values(notices.refusals).map(({ text }) => text))];
  const why = reasons.length > 1 ? `${reasons.length} precisam de você.` : refused
    ?? (isOffline ? 'Sem internet. ' : isServerDown ? 'O sistema não está respondendo. ' : '');
  const where = !isStored ? ' Este celular não deixa guardar: não feche a página.'
    : refused ? '' : `Está tudo guardado neste celular e sobe sozinho quando ${isOffline || !isServerDown ? 'a internet' : 'ele'} voltar.`;
  return (
    <>
      {changed}
      {openList}
      <div role="status" className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900', className)}>
        {isInBar && <ShiftMark />}
        <Icon className="h-5 w-5 shrink-0" />
        <p className="min-w-[12rem] flex-1">{what} {why}{where}</p>
        {canSend && <Button type="button" variant="outline" size="sm" className="bg-background" onClick={() => { void retry(); }}>Enviar agora</Button>}
        {/* Só com a tela de lançar fechada: nela, o que foi descartado continuaria aparecendo como a última marca */}
        {isInBar && <Button type="button" variant="ghost" size="sm" className="underline" onClick={() => list.open('lista')}>{refused ? 'Resolver' : 'Ver a lista'}</Button>}
      </div>
    </>
  );
}

/** Os nomes que estavam na tela podem não ser mais os certos. Fica até o juiz dizer que conferiu. */
function ChangedNotice({ modalityId }: { modalityId: number }) {
  const { currentEventId } = useAuth();
  const { dismissChange } = useScoreQueue();
  const { model, modality } = describeOwner(useQueryClient(), currentEventId!, { modalityId, athleteId: '', teamId: null });
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      <TriangleAlert className="h-5 w-5 shrink-0" />
      <p className="min-w-[12rem] flex-1">
        {modality && <strong>{modality}. </strong>}
        A organização mudou esta prova enquanto este celular estava sem internet. {model && isBlind(model.fields) ? 'Confira os números.' : 'Confira os nomes e as marcas.'}
      </p>
      <Button type="button" variant="outline" size="sm" className="bg-background" onClick={() => dismissChange(modalityId)}>Já conferi</Button>
    </div>
  );
}
