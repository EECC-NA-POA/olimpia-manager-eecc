import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, Loader2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { RowBox } from '@/components/ui/row-box';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useConfirmScores } from '@/hooks/useScoring';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Score } from '@/lib/api/scores';
import { isConfirmed, summarizeScore } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { readScore } from './readScore';

export interface ConfirmableEntry {
  id: string;
  name: string;
  /** O que está na folha ao lado do nome */
  number?: string;
  /** As notas deste juiz que aparecem na tela: uma, ou a de cada atleta da equipe */
  scores: Score[];
}

/** Quanto falta lançar. Fica na mesma linha do botão de conferir. */
export interface Progress {
  scored: number;
  total: number;
  /** "na bateria 2" */
  place?: string;
  /** Nenhuma nota desta tela espera conferência, de juiz nenhum */
  isConfirmed: boolean;
}

interface ConfirmScoresProps {
  eventId: string;
  modalityId: number;
  judgeId: string;
  /** Bateria ou modalidade que está na tela */
  context: string;
  fields: CampoModelo[];
  modelFields?: CampoModelo[];
  entries: ConfirmableEntry[];
  /** Quem acabou de enviar já veio para conferir */
  startsOpen?: boolean;
  /** Como mostrar a nota para comparar com o papel. Sem isto, o resultado grande e as outras marcas embaixo do nome. */
  renderScore?: (values: Score['values']) => ReactNode;
  /** Sem isto aparece só o botão */
  progress?: Progress;
  /** Marcas que ainda não subiram: conferir agora mostraria como oficial o que o banco ainda não tem */
  waitingCount?: number;
}

const isPending = ({ scores }: ConfirmableEntry) => scores.some(({ values }) => !isConfirmed(values));
const describeProgress = ({ scored, total, place, isConfirmed: isChecked }: Progress) =>
  [`${scored} de ${total} com nota`, place && ` ${place}`, isChecked && scored > 0 && ', conferidos'].filter(Boolean).join('');

/** O juiz compara com o papel e confirma. Até lá, o atleta vê o resultado como provisório. */
export function ConfirmScores({ startsOpen, progress, waitingCount = 0, ...props }: ConfirmScoresProps) {
  // Na URL, o voltar do celular fecha só esta tela
  const panel = useUrlPanel('conferir');
  const [params] = useSearchParams();
  const isLaunching = params.has('lancar');
  /** Pelo que estava escrito: quem teve a nota corrigida depois volta a ficar sem marcar */
  const [marked, setMarked] = useState<string[]>([]);
  const id = String(props.modalityId);
  const scored = props.entries.filter(({ scores }) => scores.length > 0);
  const pending = scored.filter(isPending);

  // Quem acabou de enviar: abre sozinha uma vez, depois que a tela de lançar saiu e as notas chegaram
  const hasStarted = useRef(!startsOpen);
  const canStart = pending.length > 0 && !isLaunching;
  useEffect(() => {
    if (hasStarted.current || !canStart) return;
    hasStarted.current = true;
    panel.open(id);
  }, [canStart, id, panel]);

  const isAllScored = !!progress && progress.scored === progress.total;
  const isAllDone = pending.length === 0 && (progress ? isAllScored && progress.isConfirmed : scored.length > 0);
  if (!progress && scored.length === 0) return null;

  const count = pending.length === 1 ? 'Conferir 1 resultado' : `Conferir ${pending.length === progress?.total ? 'os ' : ''}${pending.length} resultados`;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        {isAllDone ? (
          <p className="flex items-center gap-2 font-medium text-green-800">
            <CheckCheck aria-hidden className="h-5 w-5 shrink-0" />
            {progress ? 'Tudo lançado e conferido' : 'Tudo o que você lançou aqui está conferido'}
          </p>
        ) : progress && !(isAllScored && pending.length > 0) && <p>{describeProgress(progress)}</p>}
        {pending.length > 0 && (
          <Button
            variant={isAllScored && waitingCount === 0 ? 'default' : 'outline'}
            className={cn('h-12 text-base', progress && !isAllScored ? 'shrink-0' : 'w-full sm:w-auto')}
            disabled={waitingCount > 0}
            onClick={() => panel.open(id)}
          >
            <CheckCheck aria-hidden className="mr-2 h-5 w-5" />
            {progress && !isAllScored ? `Conferir ${pending.length}` : count}
          </Button>
        )}
      </div>
      {waitingCount > 0 && pending.length > 0 && (
        <p className="mt-1 text-sm">Espere o envio de {waitingCount === 1 ? '1 marca' : `${waitingCount} marcas`} para conferir.</p>
      )}
      {panel.value === id && waitingCount === 0 && (
        <ConfirmScreen {...props} entries={pending} marked={marked} onMark={setMarked} onClose={panel.close} />
      )}
    </div>
  );
}

interface ConfirmScreenProps extends Omit<ConfirmScoresProps, 'startsOpen' | 'progress' | 'waitingCount'> {
  marked: string[];
  onMark: (marked: string[]) => void;
  onClose: () => void;
}

function ConfirmScreen({ eventId, modalityId, judgeId, context, fields, modelFields, entries, renderScore, marked, onMark, onClose }: ConfirmScreenProps) {
  // Uma nota que mudasse aqui, já marcada, seria confirmada sem o juiz ver
  usePauseRefresh();
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Dois toques muito rápidos chegam antes de o botão travar */
  const isSending = useRef(false);
  const confirm = useConfirmScores();

  const rows = entries.map(entry => ({ ...entry, mark: JSON.stringify([context, entry.id, entry.scores.map(({ values }) => summarizeScore(fields, values))]) }));
  const selected = rows.filter(({ mark }) => marked.includes(mark));
  const isAllMarked = selected.length === rows.length;
  const hasNumbers = rows.some(({ number }) => number);

  const toggle = (mark: string) => onMark(marked.includes(mark) ? marked.filter(other => other !== mark) : [...marked, mark]);
  const send = () => {
    if (isSending.current) return;
    isSending.current = true;
    confirm.mutate(
      { eventId, modalityId, judgeId, scores: selected.flatMap(({ scores }) => scores) },
      { onSuccess: () => { onMark([]); onClose(); }, onSettled: () => { isSending.current = false; } },
    );
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className={cn('flex max-w-lg flex-col gap-0 overflow-hidden p-0', FULL_SCREEN_ON_PHONE, 'max-sm:p-0')}
        // Sem isto o foco vai para a primeira caixa e um toque no teclado marcaria alguém
        onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus(); }}
      >
        <div className="space-y-1 border-b px-4 py-3 pr-14 sm:px-6">
          <DialogTitle ref={titleRef} tabIndex={-1} className="font-display text-2xl leading-tight text-olimpics-green-deep outline-none">Conferir resultados</DialogTitle>
          <DialogDescription className="break-words text-base text-foreground">{context}</DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
          {rows.length === 0 ? (
            <p className="py-8 text-center">Não falta conferir nada aqui.</p>
          ) : (
            <>
              <p>Compare com o papel e marque os que estão certos.</p>
              <RowBox label="Resultados para conferir">
                {rows.map(({ id, mark, name, number, scores }) => {
                  const isOn = marked.includes(mark);
                  // Atleta que entrou depois na equipe pode ter outro valor: os dois aparecem
                  const parts = [...new Map(scores.map(({ values }) => [summarizeScore(fields, values), readScore(fields, values, modelFields)])).values()];
                  const rest = parts.map(part => part.rest).filter(Boolean).join(' / ');
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isOn}
                        onClick={() => toggle(mark)}
                        className={cn(
                          'grid min-h-14 w-full items-center gap-x-2.5 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none',
                          hasNumbers ? 'grid-cols-[1.75rem_minmax(2.5rem,auto)_minmax(0,1fr)_auto]' : 'grid-cols-[1.75rem_minmax(0,1fr)_auto]',
                          isOn && 'bg-primary/10',
                        )}
                      >
                        <span aria-hidden className={cn('flex h-7 w-7 items-center justify-center rounded-md border-2', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-white')}>
                          {isOn && <Check className="h-5 w-5" />}
                        </span>
                        {hasNumbers && <span className="font-display text-2xl font-bold leading-none tabular-nums text-olimpics-green-deep">{number}</span>}
                        <span className="min-w-0">
                          <span className="block break-words leading-snug">{name}</span>
                          {renderScore ? renderScore(scores.at(-1)!.values) : rest && <span className="block break-words text-sm text-muted-foreground">{rest}</span>}
                        </span>
                        {!renderScore && (
                          <span className="text-right">
                            {parts.map(({ situation, main }) => situation ?? main).filter(Boolean).map(text => (
                              <span key={text} className={cn('block', parts.some(({ main }) => main === text) ? 'font-display text-2xl font-bold leading-none tabular-nums' : 'ml-auto max-w-[6.5rem] text-sm font-medium leading-tight')}>{text}</span>
                            ))}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </RowBox>
              {rows.length > 1 && (
                <Button variant="outline" className="h-auto min-h-12 w-full whitespace-normal text-base" onClick={() => onMark(isAllMarked ? [] : rows.map(({ mark }) => mark))}>
                  {isAllMarked ? 'Desmarcar todos' : `Todos estão certos: marcar os ${rows.length}`}
                </Button>
              )}
              <p className="text-sm text-muted-foreground">Achou um errado? Deixe sem marcar, volte e toque nele para corrigir.</p>
            </>
          )}
        </div>

        <div className="border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {rows.length === 0 ? (
            <Button variant="outline" className="h-12 w-full text-base" onClick={onClose}>Voltar</Button>
          ) : (
            <>
              <p className="mb-2 text-center text-sm">{selected.length} de {rows.length} {rows.length === 1 ? 'marcado' : 'marcados'}. Depois de confirmar, o atleta vê como oficial.</p>
              <Button className="h-12 w-full text-base" disabled={selected.length === 0 || confirm.isPending} onClick={send}>
                {confirm.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {selected.length === 0 ? 'Marque os que estão certos' : `Confirmar ${selected.length}`}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
