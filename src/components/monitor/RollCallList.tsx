import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { readDraft } from '@/lib/rollCallDraft';
import { getNewDraftTarget, getRepresentationLabel } from '@/components/attendance/representation';

const STEP = 20;

interface RollCallListProps {
  userId: string;
  mine: Representation[];
  rollCalls: RollCall[];
  canEdit: boolean;
  onOpen: (rollCallId: string) => void;
  onCreate: (representationId: string) => void;
}

const formatTime = (date: string) => format(new Date(date), 'HH:mm');

export function RollCallList({ userId, mine, rollCalls, canEdit, onOpen, onCreate }: RollCallListProps) {
  const [modalityId, setModalityId] = useState('all');
  const [isChoosing, setIsChoosing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(STEP);

  const modalities = [...new Map(rollCalls.map(({ representation }) => [representation.modalityId.toString(), getRepresentationLabel(representation)]))]
    .sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR'));
  const found = rollCalls.filter(({ representation }) => modalityId === 'all' || representation.modalityId.toString() === modalityId);
  const hiddenCount = found.length - visibleCount;
  const unsaved = canEdit ? mine.filter(({ id }) => readDraft(userId, getNewDraftTarget(id))) : [];

  return (
    <div className="space-y-4">
      {canEdit && mine.length > 0 && (
        <PageActions>
          <Button size="lg" className="h-14 text-base sm:h-11" onClick={() => mine.length === 1 ? onCreate(mine[0].id) : setIsChoosing(true)}>
            <Plus />
            Fazer nova chamada
          </Button>
        </PageActions>
      )}

      {unsaved.map(representation => (
        <div key={representation.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">Você começou uma chamada de <strong>{getRepresentationLabel(representation)}</strong> e não salvou.</p>
          <Button variant="outline" className="bg-background" onClick={() => onCreate(representation.id)}>Continuar</Button>
        </div>
      ))}

      {rollCalls.length === 0 ? (
        mine.length === 0
          ? <EmptyState title="Nenhuma chamada por aqui" description="Só o monitor da modalidade faz a chamada. A organização ou a delegação escolhe quem é monitor em Representantes." />
          : <EmptyState title="Nenhuma chamada ainda" description="As chamadas que você salvar aparecem aqui." />
      ) : (
        <>
          {modalities.length > 1 && (
            <div className="space-y-2 sm:max-w-xs">
              <Label htmlFor="roll-call-modality">Modalidade</Label>
              <Select value={modalityId} onValueChange={value => { setModalityId(value); setVisibleCount(STEP); }}>
                <SelectTrigger id="roll-call-modality"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {modalities.map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <ul className="space-y-3">
            {found.slice(0, visibleCount).map(rollCall => (
              <li key={rollCall.id}>
                <button
                  type="button"
                  onClick={() => onOpen(rollCall.id)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-semibold first-letter:uppercase">
                      {format(new Date(rollCall.start), "EEEE, dd 'de' MMMM", { locale: ptBR })}, {formatTime(rollCall.start)}
                      {rollCall.end && ` às ${formatTime(rollCall.end)}`}
                    </span>
                    <span className="block break-words">{getRepresentationLabel(rollCall.representation)}</span>
                    {rollCall.description && <span className="block break-words text-sm text-muted-foreground">{rollCall.description}</span>}
                    {rollCall.creatorName && <span className="block break-words text-sm text-muted-foreground">Feita por {rollCall.creatorName}</span>}
                    {rollCall.notes && <span className="block break-words text-sm text-amber-800">Observação: {rollCall.notes}</span>}
                    {canEdit && readDraft(userId, rollCall.id) && <span className="block text-sm font-semibold text-amber-800">Você tem mudanças não salvas nesta chamada</span>}
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 && (
            <Button variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>Mostrar mais ({hiddenCount})</Button>
          )}
        </>
      )}

      {isChoosing && (
        <Dialog open onOpenChange={setIsChoosing}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Chamada de qual modalidade?</DialogTitle>
              <DialogDescription>São as modalidades em que você é monitor.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              {mine.map(representation => (
                <Button
                  key={representation.id}
                  variant="outline"
                  className="h-auto w-full justify-between gap-3 whitespace-normal py-3 text-left"
                  onClick={() => onCreate(representation.id)}
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">{getRepresentationLabel(representation)}</span>
                    <span className="block break-words font-normal text-muted-foreground">{representation.branchName}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0" />
                </Button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
