import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDeleteRollCall, useSaveRollCall } from '@/hooks/useAttendance';
import type { AttendanceStatus, Representation, RollCall, RollCallMark } from '@/lib/api/attendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { fromDateTimeInput, toDateTimeInput } from '@/lib/dates';
import { createId, readDraft, type RollCallDraft, writeDraft } from '@/lib/rollCallDraft';
import { matchesSearch } from '@/lib/text';
import { AttendanceRow } from './AttendanceRow';
import { getNewDraftTarget, getRepresentationLabel } from '@/components/attendance/representation';

const SEARCH_FROM = 8;
const DEFAULT_DESCRIPTION = 'Chamada de presença';

interface RollCallFormProps {
  userId: string;
  representation: Representation;
  rollCall: RollCall | null;
  athletes: NumberedAthlete[];
  savedMarks: RollCallMark[];
  canEdit: boolean;
  canDelete: boolean;
  onClose: () => void;
}

const getInitial = (rollCall: RollCall | null): RollCallDraft => ({
  id: rollCall?.id ?? createId(),
  start: toDateTimeInput(rollCall?.start ?? new Date()),
  end: rollCall?.end ? toDateTimeInput(rollCall.end) : '',
  description: rollCall?.description ?? '',
  notes: rollCall?.notes ?? '',
  marks: {},
});

export function RollCallForm({ userId, representation, rollCall, athletes, savedMarks, canEdit, canDelete, onClose }: RollCallFormProps) {
  const draftTarget = rollCall?.id ?? getNewDraftTarget(representation.id);
  const save = useSaveRollCall();
  const remove = useDeleteRollCall();
  const [initial, setInitial] = useState(() => getInitial(rollCall));
  const [recovered, setRecovered] = useState(() => canEdit ? readDraft(userId, draftTarget) : null);
  const [draft, setDraft] = useState(recovered ?? initial);
  const [search, setSearch] = useState('');
  const [question, setQuestion] = useState<'leave' | 'delete' | 'nobody' | null>(null);
  /** Salvou ou descartou: nada mais deve ser guardado no aparelho */
  const isDone = useRef(false);
  const isSending = useRef(false);

  const isNew = !rollCall;
  const { marks } = draft;
  const saved = new Map(savedMarks.map(({ athleteId, status }) => [athleteId, status]));
  const getStatus = (athleteId: string): AttendanceStatus | undefined => marks[athleteId] ?? saved.get(athleteId);
  const detailsChanged = (['start', 'end', 'description', 'notes'] as const).some(field => draft[field] !== initial[field]);
  const changedMarks = athletes.filter(({ id }) => marks[id] && marks[id] !== saved.get(id)).map(({ id }) => ({ athleteId: id, status: marks[id] }));
  const isDirty = detailsChanged || changedMarks.length > 0;

  useEffect(() => {
    if (canEdit && !isDone.current) writeDraft(userId, draftTarget, isDirty ? draft : null);
  }, [canEdit, userId, draftTarget, draft, isDirty]);

  const change = (changes: Partial<RollCallDraft>) => setDraft(current => ({ ...current, ...changes }));
  const mark = (athleteId: string, status: AttendanceStatus) =>
    setDraft(current => ({ ...current, marks: { ...current.marks, [athleteId]: status } }));

  const count = (status: AttendanceStatus | undefined) => athletes.filter(({ id }) => getStatus(id) === status).length;
  const unmarkedCount = count(undefined);
  const found = athletes.filter(({ name, number }) => matchesSearch(name, search) || number === search.trim());
  const formerCount = savedMarks.filter(({ athleteId }) => !athletes.some(({ id }) => id === athleteId)).length;
  const dateError = !draft.start ? 'Escolha a data e a hora do início.' : draft.end && draft.end < draft.start ? 'O fim precisa ser depois do início.' : null;

  const close = () => {
    isDone.current = true;
    writeDraft(userId, draftTarget, null);
    onClose();
  };

  const startOver = () => {
    const fresh = getInitial(rollCall);
    setInitial(fresh);
    setDraft(fresh);
    setRecovered(null);
  };

  const submit = () => {
    if (isSending.current || dateError) return;
    isSending.current = true;
    setQuestion(null);
    save.mutate({
      id: draft.id,
      isNew,
      representationId: representation.id,
      userId,
      details: isNew || detailsChanged ? {
        start: fromDateTimeInput(draft.start),
        end: draft.end ? fromDateTimeInput(draft.end) : null,
        description: draft.description.trim() || DEFAULT_DESCRIPTION,
        notes: draft.notes.trim(),
      } : null,
      marks: isNew ? athletes.map(({ id }) => ({ athleteId: id, status: marks[id] ?? 'ausente' })) : changedMarks,
    }, {
      onSuccess: close,
      onSettled: () => { isSending.current = false; },
    });
  };

  /** Apagada, a chamada some da lista e esta tela sai antes do retorno do `mutate` */
  const submitDelete = () => remove.mutateAsync(draft.id).then(close, () => setQuestion(null));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Button variant="outline" disabled={save.isPending} onClick={() => isDirty && canEdit ? setQuestion('leave') : close()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <h1 className="break-words text-xl font-bold">{isNew ? 'Nova chamada' : 'Chamada'}: {getRepresentationLabel(representation)}</h1>
        {draft.start && (
          <p className="text-muted-foreground first-letter:uppercase">
            {format(new Date(draft.start), "EEEE, dd 'de' MMMM, HH:mm", { locale: ptBR })}
          </p>
        )}
      </div>

      {!canEdit && <ReadOnlyNotice />}
      {recovered && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">Recuperamos o que você tinha marcado e não salvou.</p>
          <Button variant="outline" className="bg-background" onClick={startOver}>Começar de novo</Button>
        </div>
      )}

      <section aria-label="Presença" className="space-y-3">
        <p>
          <strong className="text-green-800">Presentes: {count('presente')}</strong>, <strong className="text-amber-800">atrasados: {count('atrasado')}</strong>, <strong className="text-red-700">ausentes: {count('ausente')}</strong>
          {unmarkedCount > 0 && <>, sem marcar: {unmarkedCount}</>}
        </p>
        {isNew && <p className="text-sm text-muted-foreground">Toque em quem veio. Quem ficar sem marcar é salvo como ausente.</p>}
        {athletes.length > SEARCH_FROM && <SearchInput label="Buscar por nome ou número" value={search} onChange={setSearch} />}
        {canEdit && unmarkedCount > 1 && (
          <Button
            variant="outline"
            className="h-auto whitespace-normal py-2"
            onClick={() => change({ marks: { ...marks, ...Object.fromEntries(athletes.filter(({ id }) => !getStatus(id)).map(({ id }) => [id, 'presente' as const])) } })}
          >
            Marcar os {unmarkedCount} que faltam como presentes
          </Button>
        )}
        {found.length === 0 && athletes.length > 0 && <p className="py-6 text-center text-muted-foreground">Ninguém encontrado com este nome ou número.</p>}
        <ul className="grid gap-3 lg:grid-cols-2">
          {found.map(athlete => (
            <AttendanceRow key={athlete.id} athlete={athlete} status={getStatus(athlete.id)} disabled={!canEdit || save.isPending} onChange={status => mark(athlete.id, status)} />
          ))}
        </ul>
        {formerCount > 0 && (
          <p className="text-sm text-muted-foreground">
            {formerCount === 1 ? '1 pessoa marcada nesta chamada já não está inscrita' : `${formerCount} pessoas marcadas nesta chamada já não estão inscritas`} na modalidade.
          </p>
        )}
      </section>

      <fieldset disabled={!canEdit} className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <legend className="sr-only">Data, descrição e observação</legend>
        <div className="space-y-2">
          <Label htmlFor="roll-call-start">Início</Label>
          <Input id="roll-call-start" type="datetime-local" value={draft.start} onChange={event => change({ start: event.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="roll-call-end">Fim (opcional)</Label>
          <Input id="roll-call-end" type="datetime-local" value={draft.end} onChange={event => change({ end: event.target.value })} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="roll-call-description">Descrição (opcional)</Label>
          <Input id="roll-call-description" placeholder="Ex.: Treino de terça" value={draft.description} onChange={event => change({ description: event.target.value })} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="roll-call-notes">Observação (opcional)</Label>
          <Textarea
            id="roll-call-notes"
            className="text-base"
            rows={3}
            value={draft.notes}
            onChange={event => change({ notes: event.target.value })}
            aria-describedby="roll-call-notes-hint"
          />
          <p id="roll-call-notes-hint" className="text-sm text-muted-foreground">Veio alguém que não está na lista? Escreva o nome aqui.</p>
        </div>
      </fieldset>

      {canDelete && (
        <Button variant="ghost" className="w-full text-red-700 hover:bg-red-50 hover:text-red-700 sm:w-auto" disabled={save.isPending} onClick={() => setQuestion('delete')}>
          <Trash2 className="mr-2 h-4 w-4" />
          Excluir esta chamada
        </Button>
      )}

      {canEdit && (
        <ActionBar>
          {dateError && <p role="alert" className="mb-2 text-sm text-red-700">{dateError}</p>}
          <Button
            size="lg"
            className="w-full"
            disabled={save.isPending || !!dateError || (!isNew && !isDirty)}
            onClick={() => isNew && athletes.every(({ id }) => !marks[id]) ? setQuestion('nobody') : submit()}
          >
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isNew || isDirty ? 'Salvar chamada' : 'Tudo salvo'}
          </Button>
        </ActionBar>
      )}

      {question === 'leave' && (
        <ConfirmDialog
          title="Sair sem salvar?"
          description="O que você marcou nesta chamada será perdido."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar a chamada"
          destructive
          onConfirm={close}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'nobody' && (
        <ConfirmDialog
          title="Ninguém veio?"
          description={`Você não marcou ninguém. ${athletes.length === 1 ? 'O atleta será salvo' : `Os ${athletes.length} atletas serão salvos`} como ausente${athletes.length === 1 ? '' : 's'}.`}
          confirmLabel="Salvar todos como ausentes"
          cancelLabel="Voltar e marcar"
          onConfirm={submit}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'delete' && rollCall && (
        <ConfirmDialog
          title="Excluir esta chamada?"
          description={`A chamada de ${getRepresentationLabel(representation)} e todas as presenças dela serão apagadas. Não dá para desfazer.`}
          confirmLabel="Excluir chamada"
          destructive
          isSaving={remove.isPending}
          onConfirm={submitDelete}
          onClose={() => setQuestion(null)}
        />
      )}
    </div>
  );
}
