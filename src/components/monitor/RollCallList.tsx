import { ChevronRight, Plus } from 'lucide-react';
import { isThisYear } from 'date-fns';
import { showDate } from '@/i18n/format';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MoreButton, RowBox } from '@/components/ui/row-box';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { readDraft } from '@/lib/rollCallDraft';
import { canStillSend, type WaitingRollCall } from '@/lib/rollCallQueue';
import { getDraftTarget, getNewDraftTarget, getRepresentationLabel, hasManyBranches } from '@/components/attendance/representation';
import { formatTimes, getAuthorship } from './rollCallText';
import { rich, t } from '@/i18n/t';

const STEP = 20;
const FILTER_FROM = 8;
/** No lugar da modalidade, no endereço, enquanto a pessoa escolhe: o voltar do celular fecha só a pergunta */
const CHOOSING = 'escolher';

/** Fica em `MonitorDashboard`: quem abre uma chamada e volta acha a lista como deixou */
export interface RollCallView {
  /** 'all' ou o id */
  modalityId: string;
  pages: number;
}

interface RollCallListProps {
  userId: string;
  mine: Representation[];
  rollCalls: RollCall[];
  queued: WaitingRollCall[];
  canEdit: boolean;
  view: RollCallView;
  onViewChange: (view: RollCallView) => void;
  onOpen: (rollCallId: string) => void;
  /** A chamada nova, pelo id da modalidade em que a pessoa é monitora */
  newPanel: ReturnType<typeof useUrlPanel>;
}

export function RollCallList({ userId, mine, rollCalls, queued, canEdit, view, onViewChange, onOpen, newPanel }: RollCallListProps) {
  const modalities = [...new Map(rollCalls.map(({ representation }) => [representation.modalityId.toString(), getRepresentationLabel(representation)]))]
    .sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR'));
  const hasFilter = modalities.length > 1 && rollCalls.length > FILTER_FROM;
  // Excluir uma chamada pode tirar da lista a modalidade escolhida, ou o próprio filtro
  const modalityId = hasFilter && modalities.some(([id]) => id === view.modalityId) ? view.modalityId : 'all';
  const found = rollCalls.filter(({ representation }) => modalityId === 'all' || representation.modalityId.toString() === modalityId);
  const visibleCount = view.pages * STEP;
  const unsaved = canEdit ? mine.filter(({ id }) => readDraft(userId, getNewDraftTarget(id))) : [];

  return (
    <div className="space-y-4">
      {canEdit && mine.length > 0 && (
        <PageActions>
          <Button size="lg" className="h-14 px-4 text-base sm:h-11 sm:px-8" onClick={() => newPanel.open(mine.length === 1 ? mine[0].id : CHOOSING)}>
            <Plus />
            {t('Fazer nova chamada')}
          </Button>
        </PageActions>
      )}

      {unsaved.map(representation => (
        <div key={representation.id} className="flex max-w-3xl flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">{rich`Você começou uma chamada de ${<strong>{getRepresentationLabel(representation)}</strong>} e não salvou.`}</p>
          <Button variant="outline" className="bg-background" onClick={() => newPanel.open(representation.id)}>{t('Continuar')}</Button>
        </div>
      ))}

      {rollCalls.length === 0 ? (
        <EmptyState
          title={t('Nenhuma chamada ainda')}
          description={mine.length > 0 ? t('As chamadas que você salvar aparecem aqui.') : t('As chamadas que os monitores salvarem aparecem aqui.')}
        />
      ) : (
        <>
          {hasFilter && (
            <div className="space-y-2 sm:max-w-xs">
              <Label htmlFor="roll-call-modality">{t('Modalidade')}</Label>
              <Select value={modalityId} onValueChange={id => onViewChange({ modalityId: id, pages: 1 })}>
                <SelectTrigger id="roll-call-modality" className="text-base"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('Todas')}</SelectItem>
                  {modalities.map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <RowBox twoColumns>
            {found.slice(0, visibleCount).map(rollCall => (
              <li key={rollCall.id}>
                <RollCallRow
                  rollCall={rollCall}
                  origin={rollCall.createdBy !== userId ? getAuthorship(rollCall) : hasManyBranches(mine) && rollCall.representation.branchName}
                  waiting={queued.find(call => call.rollCall.id === rollCall.id && !call.overruled)}
                  hasDraft={canEdit && !!readDraft(userId, getDraftTarget(userId, rollCall))}
                  onOpen={() => onOpen(rollCall.id)}
                />
              </li>
            ))}
          </RowBox>
          <MoreButton hiddenCount={found.length - visibleCount} onClick={() => onViewChange({ ...view, pages: view.pages + 1 })} />
        </>
      )}

      {canEdit && newPanel.value === CHOOSING && (
        <Dialog open inHistory onOpenChange={newPanel.close}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('Chamada de qual modalidade?')}</DialogTitle>
              <DialogDescription>{t('São as modalidades em que você é monitor.')}</DialogDescription>
            </DialogHeader>
            <ChoiceList
              label={t('Modalidade da chamada')}
              choices={mine.map(representation => ({ value: representation.id, label: getRepresentationLabel(representation), hint: representation.branchName }))}
              value={null}
              onPick={newPanel.replace}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

interface RollCallRowProps {
  rollCall: RollCall;
  /** A sede e quem fez, quando não é óbvio */
  origin: string | false;
  waiting: WaitingRollCall | undefined;
  hasDraft: boolean;
  onOpen: () => void;
}

function RollCallRow({ rollCall, origin, waiting, hasDraft, onOpen }: RollCallRowProps) {
  const { representation, start, end, description, notes } = rollCall;
  const date = new Date(start);
  const formatDate = (pattern: string) => showDate(date, pattern);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid h-full min-h-16 w-full grid-cols-[2.75rem_minmax(0,1fr)_1.25rem] items-center gap-3 px-3 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="text-center text-olimpics-green-deep">
        <span className="block font-display text-[1.75rem] font-bold leading-none">{formatDate('d')}</span>
        <span className="block text-sm leading-tight">{formatDate(isThisYear(date) ? 'MMM' : 'MMM/yy')}</span>
      </span>
      <span className="min-w-0 text-sm text-muted-foreground">
        <span className="block break-words text-base font-semibold leading-snug text-foreground">{getRepresentationLabel(representation)}</span>
        <span className="block break-words first-letter:uppercase">
          {[formatDate('EEE'), formatTimes(start, end), description].filter(Boolean).join(', ')}
        </span>
        {origin && <span className="block break-words">{origin}</span>}
        {notes && <span className="block">{t('Com observação')}</span>}
        {waiting && <span className="block font-semibold text-amber-800">{!canStillSend(waiting) ? t('O sistema não aceitou') : waiting.isNew ? t('Só neste celular, falta enviar') : t('Mudança guardada, falta enviar')}</span>}
        {hasDraft && <span className="block font-semibold text-amber-800">{t('Você tem mudanças não salvas')}</span>}
      </span>
      <ChevronRight className="h-5 w-5 text-muted-foreground" />
    </button>
  );
}
