import { type ReactNode, useRef, useState } from 'react';
import { Check, CheckCheck, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { RowBox } from '@/components/ui/row-box';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Score } from '@/lib/api/scores';
import { isConfirmed, summarizeScore } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';
import { clearSavedNotices } from './clearSavedNotices';
import { readScore } from './readScore';
import { ResultText, RowContent } from './RowContent';
import { useQueueAction } from './useQueueAction';
import { bit, t } from '@/i18n/t';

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
  modalityId: number;
  /** Bateria ou modalidade que está na tela */
  context: string;
  fields: CampoModelo[];
  modelFields?: CampoModelo[];
  entries: ConfirmableEntry[];
  /** Como mostrar a nota para comparar com o papel. Sem isto, o resultado grande e as outras marcas embaixo do nome. */
  renderScore?: (values: Score['values']) => ReactNode;
  /** Sem isto aparece só o botão */
  progress?: Progress;
  /** Pessoas com marca que ainda não subiu: a conferência vai depois delas */
  waitingCount?: number;
}

const isPending = ({ scores }: ConfirmableEntry) => scores.some(({ values }) => !isConfirmed(values));
const describeProgress = ({ scored, total, place, isConfirmed: isChecked }: Progress) =>
  [t`${scored} de ${total} com nota`, place && ` ${place}`, isChecked && scored > 0 && t(', conferidos')].filter(Boolean).join('');

/** O juiz compara com o papel e confirma. Até lá, o atleta vê o resultado como provisório. */
export function ConfirmScores({ progress, waitingCount = 0, ...props }: ConfirmScoresProps) {
  // Na URL, o voltar do celular fecha só esta tela
  const panel = useUrlPanel('conferir');
  /** Pelo que estava escrito: quem teve a nota corrigida depois volta a ficar sem marcar */
  const [marked, setMarked] = useState<string[]>([]);
  const id = String(props.modalityId);
  const { getRefusal } = useScoreQueue();
  /** Marca que o sistema não aceitou, ou que espera uma resposta: não há o que conferir ainda */
  const isStuck = ({ athleteId }: Score) => { const refusal = getRefusal(props.modalityId, athleteId); return !!refusal && refusal.type !== 'changed'; };
  const scored = props.entries.filter(({ scores }) => scores.length > 0 && !scores.some(isStuck));
  const pending = scored.filter(isPending);
  const { key: address } = useLocation();

  const isAllScored = !!progress && progress.scored === progress.total;
  const isAllDone = pending.length === 0 && (progress ? isAllScored && progress.isConfirmed : scored.length > 0);
  if (!progress && scored.length === 0) return null;

  const count = pending.length === 1 ? t('Conferir 1 resultado') : t`Conferir ${pending.length === progress?.total ? bit`os ` : bit``}${pending.length} resultados`;
  return (
    <div>
      {/* Com a altura do botão mesmo sem ele: a primeira nota não pode empurrar a lista */}
      <div className={cn('flex items-center justify-between gap-3', progress && 'min-h-12')}>
        {isAllDone ? (
          <p className="flex items-center gap-2 font-medium text-green-800">
            <CheckCheck aria-hidden className="h-5 w-5 shrink-0" />
            {progress ? t('Tudo lançado e conferido') : t('Tudo o que você lançou aqui está conferido')}
          </p>
        ) : progress && !(isAllScored && pending.length > 0) && <p>{describeProgress(progress)}</p>}
        {pending.length > 0 && (
          <Button
            variant={isAllScored ? 'default' : 'outline'}
            className={cn('min-h-12 text-base', progress && !isAllScored ? 'shrink-0' : 'h-auto w-full whitespace-normal sm:w-auto')}
            onClick={() => { clearSavedNotices(); panel.open(id); }}
          >
            <CheckCheck aria-hidden className="mr-2 h-5 w-5" />
            {progress && !isAllScored ? t`Conferir ${pending.length}` : count}
          </Button>
        )}
      </div>
      {pending.length > 0 && <WaitingNotice key={address} count={waitingCount} />}
      {panel.value === id && (
        <ConfirmScreen {...props} entries={pending} marked={marked} onMark={setMarked} onClose={panel.close} />
      )}
    </div>
  );
}

interface ConfirmScreenProps extends Omit<ConfirmScoresProps, 'progress' | 'waitingCount'> {
  marked: string[];
  onMark: (marked: string[]) => void;
  onClose: () => void;
}

function ConfirmScreen({ modalityId, context, fields, modelFields, entries, renderScore, marked, onMark, onClose }: ConfirmScreenProps) {
  // Uma nota que mudasse aqui, já marcada, seria confirmada sem o juiz ver
  usePauseRefresh();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const queue = useScoreQueue();
  const { isSending, run } = useQueueAction();
  /** Enquanto envia, a tela continua com quem foi confirmado agora */
  const [sent, setSent] = useState<ConfirmableEntry[] | null>(null);

  const rows = (sent ?? entries).map(entry => ({ ...entry, mark: JSON.stringify([context, entry.id, entry.scores.map(({ values }) => summarizeScore(fields, values))]) }));
  const selected = rows.filter(({ mark }) => marked.includes(mark));
  const isAllMarked = selected.length === rows.length;
  const hasNumbers = rows.some(({ number }) => number);

  const toggle = (mark: string) => onMark(marked.includes(mark) ? marked.filter(other => other !== mark) : [...marked, mark]);
  const send = () => {
    setSent(entries);
    void run({
      store: () => queue.confirm(selected.flatMap(({ scores }) => scores), { modalityId }),
      sentText: t('Resultados conferidos'),
      storedText: t('Conferência guardada neste celular'),
      refusedText: t('A conferência não foi salva'),
      onDone: () => { onMark([]); onClose(); },
    });
  };

  return (
    <Dialog open inHistory onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className={cn('flex max-w-lg flex-col gap-0 overflow-hidden p-0', FULL_SCREEN_ON_PHONE, 'max-sm:p-0')}
        // Sem isto o foco vai para a primeira caixa e um toque no teclado marcaria alguém
        onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus(); }}
      >
        <div className="space-y-1 border-b px-4 py-3 pr-14 sm:px-6">
          <DialogTitle ref={titleRef} tabIndex={-1} className="font-display text-2xl leading-tight text-olimpics-green-deep outline-none">{t('Conferir resultados')}</DialogTitle>
          <DialogDescription className="break-words text-base text-foreground">{context}</DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
          {rows.length === 0 ? (
            <p className="py-8 text-center">{t('Não falta conferir nada aqui.')}</p>
          ) : (
            <>
              <p>{t('Compare com o papel e marque os que estão certos.')}</p>
              <RowBox label={t('Resultados para conferir')}>
                {rows.map(({ id, mark, name, number, scores }) => {
                  const isOn = marked.includes(mark);
                  // Atleta que entrou depois na equipe pode ter outro valor: os dois aparecem
                  const parts = [...new Map(scores.map(({ values }) => [summarizeScore(fields, values), readScore(fields, values, modelFields)])).values()];
                  const rest = parts.map(part => part.rest).filter(Boolean).join(' / ');
                  const results = new Map(parts.map(part => [part.situation ?? part.main, part]));
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isOn}
                        onClick={() => toggle(mark)}
                        className={cn(
                          'flex min-h-14 w-full items-center gap-2.5 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none',
                          isOn && 'bg-primary/10',
                        )}
                      >
                        <span aria-hidden className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-white')}>
                          {isOn && <Check className="h-5 w-5" />}
                        </span>
                        <RowContent
                          hasNumbers={hasNumbers}
                          number={number}
                          result={!renderScore && <span className="space-y-1 text-right">{[...results].map(([text, part]) => text && <ResultText key={text} {...part} />)}</span>}
                        >
                          <span className="block break-words leading-snug">{name}</span>
                          {renderScore ? renderScore(scores.at(-1)!.values) : rest && <span className="block break-words text-sm text-muted-foreground">{rest}</span>}
                        </RowContent>
                      </button>
                    </li>
                  );
                })}
              </RowBox>
              {rows.length > 1 && (
                <Button variant="outline" className="h-auto min-h-12 w-full whitespace-normal text-base" onClick={() => onMark(isAllMarked ? [] : rows.map(({ mark }) => mark))}>
                  {isAllMarked ? t('Desmarcar todos') : t`Todos estão certos: marcar os ${rows.length}`}
                </Button>
              )}
              <p className="text-sm text-muted-foreground">{t('Achou um errado? Deixe sem marcar, volte e toque nele para corrigir.')}</p>
            </>
          )}
        </div>

        <div className="border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {rows.length === 0 ? (
            <Button variant="outline" className="h-12 w-full text-base" onClick={onClose}>{t('Voltar')}</Button>
          ) : (
            <>
              <p className="mb-2 text-center text-sm">{t`${selected.length} de ${rows.length} ${rows.length === 1 ? bit`marcado` : bit`marcados`}. Depois de confirmar, o atleta vê como oficial.`}</p>
              <Button className="h-auto min-h-12 w-full whitespace-normal text-base disabled:bg-muted disabled:text-foreground disabled:opacity-100" disabled={selected.length === 0 || isSending} onClick={send}>
                {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {selected.length === 0 ? t('Marque os que estão certos') : t`Confirmar ${selected.length}`}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Fica até o juiz abrir ou fechar alguma coisa (`key`): sumindo sozinho, puxaria a lista embaixo do dedo */
function WaitingNotice({ count }: { count: number }) {
  const [isShown] = useState(count > 0);
  if (!isShown) return null;
  // A altura das duas frases é a mesma no celular: a que troca não mexe na lista
  return <p className="mt-1 text-sm max-sm:min-h-10">{count === 0 ? t('As marcas já foram enviadas.') : t`Falta enviar ${count === 1 ? bit`1 marca` : bit`${count} marcas`}. Os resultados ficam oficiais quando ${count === 1 ? bit`ela chegar` : bit`elas chegarem`}.`}</p>;
}
