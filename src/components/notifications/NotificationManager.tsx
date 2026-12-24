import { useRef, useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { NewButton } from '@/components/dashboard/components/NewButton';
import { Pager } from '@/components/dashboard/components/Pager';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { PageActions } from '@/components/navigation/PageHeader';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useEventBranches } from '@/hooks/useEventBranches';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { type SentNotice, useSentNotices, useSetNoticeVisibility } from '@/hooks/useSentNotices';
import { joinNames } from '@/lib/text';
import { NoticeCard } from './NoticeCard';
import { NoticeDialog } from './NoticeDialog';
import { NotificationReadersDialog } from './NotificationReadersDialog';
import { rich, t } from '@/i18n/t';

const PAGE_SIZE = 20;

interface NotificationManagerProps {
  eventId: string;
  userId: string;
  /** Sedes da delegação. Sem ela, vale o evento inteiro (organização). */
  filialIds?: string[];
}

/** Até dois nomes cabem na linha; acima disso, ou sem o nome de algum, vai só a conta */
const describe = (names: (string | undefined)[], plural: string, singular: string) => {
  if (names.length <= 2 && names.every(Boolean)) return joinNames(names as string[]);
  return names.length === 1 ? `1 ${singular}` : `${names.length} ${plural}`;
};

/** Avisos que a organização e a delegação mandam aos atletas */
export function NotificationManager({ eventId, userId, filialIds }: NotificationManagerProps) {
  const { data: readOnlyEvent } = useReadOnlyEvent(userId, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const notices = useSentNotices(eventId, userId);
  const { data: branches } = useEventBranches(eventId);
  const { data: modalities } = useEventModalities(eventId);
  const setVisibility = useSetNoticeVisibility();
  const listRef = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(1);
  const [isWriting, setIsWriting] = useState(false);
  const [hiding, setHiding] = useState<SentNotice | null>(null);
  const [showingReadersOf, setShowingReadersOf] = useState<SentNotice | null>(null);

  const getRecipients = ({ isForAll, branchIds, modalityIds }: SentNotice) => {
    if (isForAll) return t('Para todas as sedes');
    if (modalityIds.length > 0) {
      return t`Para ${describe(modalityIds.map(id => {
        const modality = modalities?.find(option => option.id === id);
        return modality && getModalityLabel(modality);
      }), t('modalidades'), t('modalidade'))}`;
    }
    if (branchIds.length > 0) return t`Para ${describe(branchIds.map(id => branches?.find(branch => branch.id === id)?.nome), t('sedes'), t('sede'))}`;
    return t('Ninguém recebeu: o aviso ficou sem destinatário');
  };

  const goToPage = (target: number) => {
    setPage(target);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="max-w-3xl space-y-4">
      {isReadOnly && <ReadOnlyNotice />}
      <QuerySection query={notices} errorMessage={t('Não foi possível carregar os avisos')}>
        {data => {
          const visible = filialIds
            ? data.filter(({ authorId, authorType }) => authorId === userId && authorType === 'representante_delegacao')
            : data;
          const totalPages = Math.ceil(visible.length / PAGE_SIZE);
          const currentPage = Math.min(page, totalPages);
          return (
            <>
              {!isReadOnly && <PageActions><NewButton label={t('Novo aviso')} onClick={() => setIsWriting(true)} /></PageActions>}
              {visible.length === 0 ? (
                <EmptyState title={t('Nenhum aviso ainda')} description={t('Os avisos que você mandar ficam aqui.')} />
              ) : (
                <ul ref={listRef} className="scroll-mt-20 space-y-3">
                  {visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(notice => (
                    <NoticeCard
                      key={notice.id}
                      notice={notice}
                      recipients={getRecipients(notice)}
                      isMine={notice.authorId === userId}
                      readOnly={isReadOnly}
                      isSaving={setVisibility.isPending}
                      onShowReaders={() => setShowingReadersOf(notice)}
                      onHide={() => setHiding(notice)}
                      onShowAgain={() => setVisibility.mutate({ id: notice.id, isVisible: true })}
                    />
                  ))}
                </ul>
              )}
              <Pager page={currentPage} totalPages={totalPages} onChange={goToPage} />
            </>
          );
        }}
      </QuerySection>

      {isWriting && <NoticeDialog eventId={eventId} userId={userId} filialIds={filialIds} onClose={() => setIsWriting(false)} />}
      {showingReadersOf && <NotificationReadersDialog notice={showingReadersOf} onClose={() => setShowingReadersOf(null)} />}
      {hiding && (
        <ConfirmDialog
          title={t('Esconder este aviso?')}
          description={<>{rich`${<strong className="break-words">{hiding.title}</strong>} some da tela dos atletas. Você pode mostrar de novo depois.`}</>}
          confirmLabel={t('Esconder aviso')}
          isSaving={setVisibility.isPending}
          onConfirm={() => setVisibility.mutate({ id: hiding.id, isVisible: false }, { onSettled: () => setHiding(null) })}
          onClose={() => setHiding(null)}
        />
      )}
    </div>
  );
}
