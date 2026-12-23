import { type ReactNode, useState } from 'react';
import { CheckCheck, Loader2 } from 'lucide-react';
import { PersonChecklist } from '@/components/dashboard/components/PersonChecklist';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useConfirmScores } from '@/hooks/useScoring';
import type { Score } from '@/lib/api/scores';
import { isConfirmed, summarizeScore } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';

export interface ConfirmableEntry {
  id: string;
  name: string;
  /** As notas deste juiz que aparecem no cartão: uma, ou a de cada atleta da equipe */
  scores: Score[];
}

interface ConfirmScoresProps {
  eventId: string;
  modalityId: number;
  judgeId: string;
  /** Bateria ou modalidade que está na tela */
  context: string;
  fields: CampoModelo[];
  entries: ConfirmableEntry[];
  /** Quem acabou de enviar já veio para conferir */
  startsOpen?: boolean;
  /** Como mostrar a nota para comparar com o papel. Sem isto, cada campo com o seu nome. */
  renderScore?: (values: Score['values']) => ReactNode;
}

const isPending = ({ scores }: ConfirmableEntry) => scores.some(({ values }) => !isConfirmed(values));

/** O juiz compara com o papel e confirma. Até lá, o atleta vê o resultado como provisório. */
export function ConfirmScores(props: ConfirmScoresProps) {
  const [isOpen, setIsOpen] = useState(!!props.startsOpen);
  const scored = props.entries.filter(({ scores }) => scores.length > 0);
  const pending = scored.filter(isPending);

  if (scored.length === 0) return null;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      {pending.length === 0 ? (
        <p className="flex items-center gap-2 font-medium text-green-800">
          <CheckCheck className="h-5 w-5 shrink-0" />
          Tudo o que você lançou aqui já foi conferido.
        </p>
      ) : (
        <>
          <p>
            <strong>{pending.length === 1 ? 'Falta conferir 1 nota.' : `Falta conferir ${pending.length} notas.`}</strong>{' '}
            O atleta já vê o resultado, com o aviso de que ele pode mudar.
          </p>
          <Button className="w-full sm:w-auto" onClick={() => setIsOpen(true)}>
            <CheckCheck className="mr-2 h-4 w-4" />
            Conferir resultados
          </Button>
        </>
      )}
      {isOpen && <ConfirmScoresDialog {...props} entries={pending} onClose={() => setIsOpen(false)} />}
    </div>
  );
}

function ConfirmScoresDialog({ eventId, modalityId, judgeId, context, fields, entries, renderScore, onClose }: ConfirmScoresProps & { onClose: () => void }) {
  // Uma nota que mudasse aqui, já marcada, seria confirmada sem o juiz ver
  usePauseRefresh();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const confirm = useConfirmScores();
  // Quem deixou de estar na lista, porque a nota mudou, não vai junto
  const selected = entries.filter(({ id }) => selectedIds.includes(id));

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Conferir resultados</DialogTitle>
          <DialogDescription>
            {context}. Compare com o papel, se houver, e marque os que estão certos. Eles passam a ser oficiais para o atleta.
          </DialogDescription>
        </DialogHeader>
        <PersonChecklist
          people={entries.map(({ id, name, scores }) => ({
            id,
            name,
            badge: renderScore?.(scores.at(-1)!.values) ?? <span className="block font-semibold">{summarizeScore(fields, scores.at(-1)!.values)}</span>,
          }))}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Voltar</Button>
          <Button
            disabled={selected.length === 0 || confirm.isPending}
            onClick={() => confirm.mutate(
              { eventId, modalityId, judgeId, scores: selected.flatMap(({ scores }) => scores) },
              { onSuccess: onClose },
            )}
          >
            {confirm.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {selected.length === 0 ? 'Marque quem está certo' : `Confirmar ${selected.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
