import { useLayoutEffect } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { OfflineReady } from '@/components/dashboard/components/OfflineReady';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { RowBox } from '@/components/ui/row-box';
import { type EventModality, getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useJudgeDownload } from '@/hooks/useJudgeDownload';
import { useKeptSearch } from '@/hooks/useKeptSearch';
import { type ModalityProgress, useModalityProgress } from '@/hooks/useModalityProgress';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { matchesSearch } from '@/lib/text';
import { t } from '@/i18n/t';

const SEARCH_FROM = 8;

type Group = 'mine' | 'other' | 'done' | 'empty';
const GROUPS: { group: Group; getTitle: (count: number) => string }[] = [
  { group: 'mine', getTitle: () => t('Você já lançou aqui') },
  { group: 'other', getTitle: () => t('Outras modalidades') },
  // Aqui não se sabe o que falta conferir: "pronta" diria que o juiz já acabou
  { group: 'done', getTitle: count => t`Tudo lançado (${count})` },
  { group: 'empty', getTitle: count => t`Sem ninguém confirmado (${count})` },
];

const getGroup = (progress?: ModalityProgress): Group => {
  if (progress?.total === 0) return 'empty';
  if (progress && !progress.isRunning && progress.scored === progress.total) return 'done';
  return progress?.isMine ? 'mine' : 'other';
};

interface ModalityPickerProps {
  eventId: string;
  judgeId: string;
  modalities: EventModality[];
  onChoose: (modalityId: number) => void;
}

/** Primeiro as que o juiz está lançando, e no fim as que já acabaram */
export function ModalityPicker({ eventId, judgeId, modalities, onChoose }: ModalityPickerProps) {
  const [search, setSearch] = useKeptSearch();
  // Só ajuda a escolher: se falhar, ficam os nomes
  const { data: progress, isLoading } = useModalityProgress(eventId, judgeId, modalities);

  const download = useJudgeDownload(eventId, judgeId, modalities, !isLoading);

  // O navegador volta ao mesmo ponto antes de a lista chegar, quando ela ainda não tem altura
  useLayoutEffect(() => {
    const { listScroll, ...state } = window.history.state ?? {};
    if (isLoading || !listScroll) return;
    window.scrollTo(0, listScroll);
    window.history.replaceState(state, '');
  }, [isLoading]);
  const choose = (modalityId: number) => {
    window.history.replaceState({ ...window.history.state, listScroll: window.scrollY }, '');
    onChoose(modalityId);
  };

  if (isLoading) return <LoadingState />;

  const rows = modalities
    .map(modality => ({ modality, label: getModalityLabel(modality), progress: progress?.get(modality.id) }))
    .filter(({ modality, progress }) => !!progress?.scored || !isCancelledModality(modality))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true }));
  if (rows.length === 0) return <EmptyState title={t('Este evento ainda não tem modalidades')} />;
  const found = rows.filter(({ label }) => matchesSearch(label, search));
  const groups = GROUPS
    .map(({ group, getTitle }) => ({ group, getTitle, rows: rows.filter(row => getGroup(row.progress) === group) }))
    .filter(group => group.rows.length > 0);
  const isOneList = search.trim() !== '' || groups.every(({ group }) => group === 'other');

  return (
    <div className="space-y-6">
      <OfflineReady {...download} />
      {rows.length > SEARCH_FROM && <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />}
      {found.length === 0 ? (
        <p className="py-6 text-center">{t('Nenhuma modalidade com este nome.')}</p>
      ) : isOneList ? (
        <ModalityList rows={found} onChoose={choose} />
      ) : groups.map(({ group, getTitle, rows }) => (
        <section key={group} aria-label={getTitle(rows.length)} className="space-y-2">
          <h2 className="font-semibold">{getTitle(rows.length)}</h2>
          <ModalityList rows={rows} onChoose={choose} />
        </section>
      ))}
    </div>
  );
}

interface ModalityItem {
  modality: EventModality;
  progress?: ModalityProgress;
}

const ModalityList = ({ rows, onChoose }: { rows: ModalityItem[]; onChoose: (modalityId: number) => void }) => (
  <RowBox twoColumns>
    {rows.map(({ modality, progress }) => (
      <ModalityRow key={modality.id} modality={modality} fields={progress?.fields} onClick={() => onChoose(modality.id)}>
        <Progress isTeam={isTeamModality(modality)} {...progress} />
      </ModalityRow>
    ))}
  </RowBox>
);

function Progress({ isTeam, scored = 0, total, isRunning, noun }: Partial<ModalityProgress> & { isTeam: boolean }) {
  const isPartial = !isRunning && scored > 0 && total !== undefined && scored < total;
  const what = !noun ? t('com nota') : scored === 1 && !isPartial ? noun.one : noun.many;
  const count = isRunning ? t('Já começou') : isPartial ? t`${scored} de ${total} ${what}` : scored > 0 && `${scored} ${what}`;
  return (
    <>
      {(isTeam || count) && <span className="block text-sm">{[isTeam && t('Em equipe'), count].filter(Boolean).join(', ')}</span>}
      {isPartial && (
        <span className="block h-2 overflow-hidden rounded-full bg-accent md:max-w-96" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(scored / total) * 100}%` }} />
        </span>
      )}
    </>
  );
}
