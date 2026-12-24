import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { flushSync } from 'react-dom';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { FoldedSection } from '@/components/dashboard/components/FoldedSection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDeleteRollCall } from '@/hooks/useAttendance';
import { ignoreSecondTap, useSingleTap } from '@/hooks/useSingleTap';
import type { AttendanceStatus, Representation, RollCall, RollCallMark } from '@/lib/api/attendance';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { fromDateTimeInput, toDateTimeInput } from '@/lib/dates';
import type { RollCallAnswer, WaitingRollCall } from '@/lib/rollCallQueue';
import { createId, readDraft, type RollCallDraft, writeDraft } from '@/lib/rollCallDraft';
import { searchPeople } from '@/lib/text';
import { getDraftTarget, getNewDraftTarget, getRepresentationLabel } from '@/components/attendance/representation';
import { AttendanceRow, hasCome } from './AttendanceRow';
import { ForgetDialog } from './ForgetDialog';
import { groupByBranch } from './groupByBranch';
import { PagedRows } from './PagedRows';
import { RollCallDetailsDialog } from './RollCallDetailsDialog';
import { formatWhen, getAuthorship } from './rollCallText';
import { bit, t } from '@/i18n/t';

const SEARCH_FROM = 8;
const STEP = 50;

interface RollCallFormProps {
  title: string;
  userId: string;
  representation: Representation;
  rollCall: RollCall | null;
  athletes: NumberedAthlete[];
  /** As do sistema, com o que ainda não subiu por cima */
  savedMarks: RollCallMark[];
  /** O que ainda não subiu desta chamada */
  waiting: WaitingRollCall | undefined;
  /** Termina quando a tela já pode fechar. O que foi salvo fica guardado antes disso. */
  onSave: (answer: Pick<RollCallAnswer, 'rollCall' | 'shownDetails'> & { marks: Omit<RollCallMark, 'rollCallId'>[] }) => Promise<void>;
  onForget: (call: WaitingRollCall) => void;
  notice?: ReactNode;
  canEdit: boolean;
  canMark: boolean;
  /** Data, descrição e observação */
  canEditDetails: boolean;
  canDelete: boolean;
  onClose: () => void;
  /** Fica depois da lista, antes de excluir */
  children?: ReactNode;
}

const getInitial = (rollCall: RollCall | null): RollCallDraft => ({
  id: rollCall?.id ?? createId(),
  start: toDateTimeInput(rollCall?.start ?? new Date()),
  end: rollCall?.end ? toDateTimeInput(rollCall.end) : '',
  description: rollCall?.description ?? '',
  notes: rollCall?.notes ?? '',
  marks: {},
});

/** "12 vieram, 10 faltaram" */
const getCountText = (cameCount: number, missedCount: number) => {
  if (cameCount === 0) return t('ninguém veio');
  const came = cameCount === 1 ? t('1 veio') : t`${cameCount} vieram`;
  if (missedCount > 0) return t`${came}, ${missedCount === 1 ? bit`1 faltou` : bit`${missedCount} faltaram`}`;
  return cameCount === 1 ? came : t`os ${came}`;
};

export function RollCallForm({
  title, userId, representation, rollCall, athletes, savedMarks, waiting, onSave, onForget, notice, canEdit, canMark, canEditDetails, canDelete, onClose, children,
}: RollCallFormProps) {
  const [draftTarget] = useState(() => rollCall ? getDraftTarget(userId, rollCall) : getNewDraftTarget(representation.id));
  const [initial, setInitial] = useState(() => getInitial(rollCall));
  /** A chamada como estava quando `initial` foi preenchido */
  const [opened, setOpened] = useState(rollCall);
  const [recovered, setRecovered] = useState(() => canMark ? readDraft(userId, draftTarget) : null);
  const [draft, setDraft] = useState(recovered ?? initial);
  const [search, setSearch] = useState('');
  const [openDialog, setOpenDialog] = useState<'details' | 'leave' | 'delete' | 'forget' | 'nobody' | null>(null);
  /** Salvou ou descartou: nada mais deve ser guardado no aparelho */
  const isDone = useRef(false);
  const discardDraft = () => {
    isDone.current = true;
    writeDraft(userId, draftTarget, null);
  };
  const [isStored, setIsStored] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const isOpen = useRef(true);
  useEffect(() => { isOpen.current = true; return () => { isOpen.current = false; }; }, []);
  const remove = useDeleteRollCall();
  const tapOnce = useSingleTap();
  const notesRef = useRef<HTMLTextAreaElement>(null);

  const { marks } = draft;
  // Cada monitor responde pela sede dele: quem é de outra só entra se for marcado
  const isFromHere = ({ branchId }: NumberedAthlete) => !representation.branchId || branchId === representation.branchId;
  const saved = new Map(savedMarks.map(({ athleteId, status }) => [athleteId, status]));
  // As chamadas antigas gravaram falta também para as outras sedes. Não vale, como na Frequência.
  athletes.forEach(athlete => {
    if (!isFromHere(athlete) && !hasCome(saved.get(athlete.id))) saved.delete(athlete.id);
  });
  const getStatus = (athleteId: string): AttendanceStatus | undefined => marks[athleteId] ?? saved.get(athleteId);
  const isHere = ({ id }: NumberedAthlete) => hasCome(getStatus(id));

  /** Chamada nova, ou que foi criada mas ficou sem nenhuma presença gravada */
  const isFirstMarking = savedMarks.length === 0;
  const isListed = (athlete: NumberedAthlete) =>
    isFromHere(athlete) ? isFirstMarking || saved.has(athlete.id) : hasCome(saved.get(athlete.id));
  const listed = athletes.filter(isListed);
  /** De quem a falta é gravada */
  const expectedIds = new Set([...listed.map(({ id }) => id), ...saved.keys()]);
  const unlisted = athletes.filter(athlete => !isListed(athlete) && (canMark || saved.has(athlete.id)));
  const newcomers = unlisted.filter(isFromHere);
  const fromOthers = unlisted.filter(athlete => !isFromHere(athlete));

  const [isOthersOpen, setIsOthersOpen] = useState(() => listed.length === 0 || fromOthers.some(isHere));
  const [isNewcomersOpen, setIsNewcomersOpen] = useState(() => newcomers.some(isHere));
  const [isNotesOpen, setIsNotesOpen] = useState(!!draft.notes);

  const isSearching = !!search.trim();
  const foundListed = searchPeople(listed, search);
  const foundNewcomers = searchPeople(newcomers, search);
  const foundFromOthers = searchPeople(fromOthers, search);

  const cameCount = athletes.filter(isHere).length;
  const missedCount = listed.filter(athlete => !isHere(athlete)).length;
  const isAllHere = missedCount === 0;
  const formerCount = savedMarks.filter(({ athleteId }) => !athletes.some(({ id }) => id === athleteId)).length;

  const detailsChanged = canEditDetails && (['start', 'end', 'description', 'notes'] as const).some(field => draft[field] !== initial[field]);
  const isDirty = detailsChanged || athletes.some(({ id }) => marks[id] && marks[id] !== saved.get(id));
  const isAllSaved = !!rollCall && !isDirty && (!isFirstMarking || listed.length === 0);
  const dateError = !draft.start ? t('Escolha a data e a hora do início.') : draft.end && draft.end <= draft.start ? t('O fim precisa ser depois do início.') : null;

  useEffect(() => {
    if (canMark && !isDone.current) setIsStored(writeDraft(userId, draftTarget, isDirty ? draft : null));
  }, [canMark, userId, draftTarget, draft, isDirty]);

  const change = (changes: Partial<RollCallDraft>) => setDraft(current => ({ ...current, ...changes }));

  /** Tirar a marca de quem não estava gravado só apaga a marca. De quem estava, vira falta. */
  const mark = (athleteIds: string[], status: AttendanceStatus) => setDraft(current => {
    const next = { ...current.marks };
    for (const id of athleteIds) {
      if (status === 'ausente' && !saved.has(id)) delete next[id];
      else next[id] = status;
    }
    return { ...current, marks: next };
  });

  const openNotes = (notes = draft.notes) => {
    // Já com o campo na tela, para o teclado abrir junto com o toque
    flushSync(() => { change({ notes }); setSearch(''); setIsNotesOpen(true); });
    notesRef.current?.focus();
  };

  const close = () => {
    discardDraft();
    onClose();
  };

  const startOver = () => {
    // O aviso some e a lista sobe: o segundo toque marcaria a pessoa que chegou ali
    ignoreSecondTap();
    // O mesmo código: a chamada pode já ter chegado ao sistema, e com outro seriam duas
    const fresh = { ...getInitial(rollCall), id: draft.id };
    setInitial(fresh);
    setOpened(rollCall);
    setDraft(fresh);
    setRecovered(null);
  };

  const submit = async () => {
    if (isDone.current) return;
    if (dateError) return setOpenDialog('details');
    if (cameCount === 0 && openDialog !== 'nobody') return setOpenDialog('nobody');
    setOpenDialog(null);
    setIsSaving(true);
    const saving = onSave({
      rollCall: {
        id: draft.id,
        representation,
        createdBy: rollCall?.createdBy ?? userId,
        ...(rollCall && !detailsChanged ? rollCall : {
          start: fromDateTimeInput(draft.start),
          end: draft.end ? fromDateTimeInput(draft.end) : null,
          description: draft.description.trim(),
          notes: draft.notes.trim(),
        }),
      },
      shownDetails: detailsChanged ? opened : null,
      marks: athletes
        .map(({ id }) => ({ athleteId: id, status: getStatus(id) ?? 'ausente' }))
        .filter(({ athleteId, status }) => status !== saved.get(athleteId) && (hasCome(status) || expectedIds.has(athleteId))),
    });
    // Já está na fila de envio: outra chamada desta modalidade começa do zero
    discardDraft();
    await saving;
    // Quem voltou pelo celular enquanto salvava já está em outra tela
    if (isOpen.current) onClose();
  };

  /** Apagada, a chamada some da lista e `MonitorDashboard` fecha esta tela */
  const submitDelete = () => remove.mutateAsync(draft.id).then(discardDraft, () => setOpenDialog(null));

  const renderRow = (athlete: NumberedAthlete) => (
    <AttendanceRow
      key={athlete.id}
      athlete={athlete}
      status={getStatus(athlete.id)}
      disabled={isSaving}
      onChange={canMark ? status => mark([athlete.id], status) : undefined}
    />
  );

  return (
    <div className="space-y-4">
      <DetailHeader title={title} isBackDisabled={isSaving} onBack={() => isDirty && canMark && !isStored ? setOpenDialog('leave') : onClose()} />
      {notice}

      <div className="flex items-center justify-between gap-3 md:justify-start">
        <div className="min-w-0">
          <p className="font-semibold leading-snug first-letter:uppercase md:text-lg">{formatWhen(draft.start, draft.end)}</p>
          {draft.description && <p className="break-words text-muted-foreground">{draft.description}</p>}
        </div>
        {canEditDetails && (
          <Button variant="outline" className="shrink-0 text-base" disabled={isSaving} onClick={() => setOpenDialog('details')}>
            <Pencil />
            {t('Mudar')}
          </Button>
        )}
      </div>

      {!canEdit && <ReadOnlyNotice />}
      {rollCall && rollCall.createdBy !== userId && (
        <p className="break-words rounded-lg bg-muted p-3">
          {t`Chamada ${representation.branchName && bit`de `}${getAuthorship(rollCall)}.${canEdit && (canMark ? bit` Só quem fez a chamada muda a data, a descrição e a observação.` : bit` Você pode ver, mas não mudar.`)}`}
        </p>
      )}
      {recovered && isDirty && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">{t('Recuperamos o que você tinha marcado e não salvou.')}</p>
          <Button variant="outline" className="bg-background" onClick={startOver}>{t('Começar de novo')}</Button>
        </div>
      )}

      <section aria-label={t('Presença')} className="space-y-3">
        {athletes.length > SEARCH_FROM && (
          <div className="md:max-w-md">
            <SearchInput label={t('Buscar por nome ou número')} value={search} onChange={setSearch} />
          </div>
        )}
        {listed.length === 0 && !isSearching && <p>{t`Ninguém de ${representation.branchName} confirmado nesta modalidade.`}</p>}
        {listed.length > 0 && !isSearching && (canMark || !isFirstMarking) && (
          <div className="flex min-h-[var(--tap-min)] items-center justify-between gap-3">
            <div>
              {!isFirstMarking && <p className="font-semibold first-letter:uppercase">{getCountText(cameCount, missedCount)}</p>}
              {canMark && <p>{t('Toque em quem veio.')}</p>}
            </div>
            {canMark && listed.length > 1 && (
              <Button
                variant="link"
                className="px-1 text-base font-semibold underline"
                disabled={isSaving}
                onClick={() => tapOnce(() => isAllHere
                  ? mark(listed.map(({ id }) => id), 'ausente')
                  : mark(listed.filter(athlete => !isHere(athlete)).map(({ id }) => id), 'presente'))}
              >
                {isAllHere ? t('Desmarcar todos') : t('Marcar todos')}
              </Button>
            )}
          </div>
        )}

        {foundListed.length > 0 && <PagedRows items={foundListed} step={STEP}>{renderRow}</PagedRows>}

        {foundNewcomers.length > 0 && (
          <FoldedSection
            title={t`Não estavam nesta chamada (${foundNewcomers.length})`}
            isOpen={isSearching || isNewcomersOpen}
            onToggle={() => setIsNewcomersOpen(!isNewcomersOpen)}
          >
            <PagedRows items={foundNewcomers} step={STEP}>{renderRow}</PagedRows>
          </FoldedSection>
        )}
        {foundFromOthers.length > 0 && (
          <FoldedSection
            title={t`Outras sedes (${foundFromOthers.length})`}
            isOpen={isSearching || isOthersOpen}
            onToggle={() => setIsOthersOpen(!isOthersOpen)}
          >
            {canMark && <p>{t('Só quem você marcar entra na chamada.')}</p>}
            {groupByBranch(foundFromOthers).map(({ id, name, athletes: people }) => (
              <div key={id} className="space-y-2">
                <h3 className="break-words text-sm font-semibold">{name} ({people.length})</h3>
                <PagedRows items={people} step={STEP}>{renderRow}</PagedRows>
              </div>
            ))}
          </FoldedSection>
        )}

        {isSearching && foundListed.length + foundNewcomers.length + foundFromOthers.length === 0 && (
          <div className="space-y-3 py-6 text-center">
            <p>{t('Ninguém com este nome ou número.')}</p>
            {canEditDetails && (
              <Button variant="outline" className="text-base" onClick={() => openNotes([draft.notes, search.trim()].filter(Boolean).join('\n'))}>
                {t('Anotar na observação')}
              </Button>
            )}
          </div>
        )}
        {formerCount > 0 && (
          <p className="text-sm text-muted-foreground">
            {t`${formerCount === 1 ? bit`1 pessoa marcada nesta chamada já não está inscrita` : bit`${formerCount} pessoas marcadas nesta chamada já não estão inscritas`} na modalidade.`}
          </p>
        )}

        {canEditDetails ? (
          <FoldedSection
            title={t('Veio alguém fora da lista?')}
            isOpen={isNotesOpen}
            onToggle={() => isNotesOpen ? setIsNotesOpen(false) : openNotes()}
          >
            <div className="space-y-2">
              <Label htmlFor="roll-call-notes">{t('Escreva o nome aqui')}</Label>
              <Textarea
                ref={notesRef}
                id="roll-call-notes"
                className="text-base"
                rows={3}
                disabled={isSaving}
                value={draft.notes}
                onChange={event => change({ notes: event.target.value })}
              />
            </div>
          </FoldedSection>
        ) : draft.notes && (
          <div className="rounded-xl border bg-card p-4">
            <p className="font-semibold">{t('Observação')}</p>
            <p className="whitespace-pre-line break-words">{draft.notes}</p>
          </div>
        )}
      </section>

      {children}
      {canDelete && (
        <Button
          variant="ghost"
          className="w-full text-base text-red-700 hover:bg-red-50 hover:text-red-700 sm:w-auto"
          disabled={isSaving}
          onClick={() => setOpenDialog('delete')}
        >
          <Trash2 />
          {t('Excluir esta chamada')}
        </Button>
      )}

      {waiting && (
        <Button
          variant="ghost"
          className="w-full text-base text-red-700 hover:bg-red-50 hover:text-red-700 sm:w-auto"
          disabled={isSaving}
          onClick={() => setOpenDialog('forget')}
        >
          <Trash2 />
          {t('Apagar deste celular')}
        </Button>
      )}

      {canMark && (
        <ActionBar>
          {!isStored && <p className="mb-2 text-sm">{t('Este celular não deixa guardar a chamada. Salve antes de sair desta tela.')}</p>}
          <Button size="lg" className="h-auto min-h-12 w-full whitespace-normal px-3 text-base md:ml-auto md:flex md:w-80" disabled={isSaving || isAllSaved} onClick={submit}>
            {isSaving && <Loader2 className="animate-spin" />}
            {isAllSaved && !isSaving ? (waiting ? t('Guardada, falta enviar') : t('Tudo salvo')) : cameCount === 0 ? t('Salvar') : t`Salvar: ${getCountText(cameCount, missedCount)}`}
          </Button>
        </ActionBar>
      )}

      {openDialog === 'details' && (
        <RollCallDetailsDialog draft={draft} dateError={dateError} onChange={change} onClose={() => setOpenDialog(null)} />
      )}
      {openDialog === 'leave' && (
        <ConfirmDialog
          title={t('Sair sem salvar?')}
          description={t('O que você marcou nesta chamada será perdido.')}
          confirmLabel={t('Sair sem salvar')}
          cancelLabel={t('Continuar a chamada')}
          destructive
          onConfirm={close}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'forget' && waiting && (
        <ForgetDialog
          call={waiting}
          onConfirm={() => { discardDraft(); onForget(waiting); onClose(); }}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'nobody' && (
        <ConfirmDialog
          title={t('Ninguém veio?')}
          description={t`Você não marcou ninguém. ${listed.length === 0 ? bit`A chamada ficará vazia.` : listed.length === 1 ? bit`A pessoa da lista será salva como ausente.` : bit`As ${listed.length} pessoas da lista serão salvas como ausentes.`}`}
          confirmLabel={listed.length === 0 ? t('Salvar chamada vazia') : t('Salvar todos como ausentes')}
          cancelLabel={t('Voltar e marcar')}
          onConfirm={submit}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'delete' && rollCall && (
        <ConfirmDialog
          title={t('Excluir esta chamada?')}
          description={t`A chamada de ${getRepresentationLabel(representation)} e todas as presenças dela serão apagadas. Não dá para desfazer.`}
          confirmLabel={t('Excluir chamada')}
          destructive
          isSaving={remove.isPending}
          onConfirm={submitDelete}
          onClose={() => setOpenDialog(null)}
        />
      )}
    </div>
  );
}
