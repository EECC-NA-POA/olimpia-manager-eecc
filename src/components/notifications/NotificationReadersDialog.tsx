import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchableList } from '@/components/dashboard/components/SearchableList';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { type SentNotice, useNoticeReaders } from '@/hooks/useSentNotices';
import { formatMoment } from '@/lib/dates';
import { t } from '@/i18n/t';

export function NotificationReadersDialog({ notice, onClose }: { notice: SentNotice; onClose: () => void }) {
  const readers = useNoticeReaders(notice.id);

  return (
    <QuestionDialog title={t('Quem leu')} description={notice.title} closeLabel={t('Fechar')} onClose={onClose}>
      <QuerySection query={readers} errorMessage={t('Não foi possível carregar quem leu')}>
        {data => data.length === 0 ? <p className="py-2">{t('Nenhuma leitura apareceu ainda.')}</p> : (
          <div className="space-y-3">
            <p className="font-semibold">{data.length === 1 ? t('1 pessoa leu') : t`${data.length} pessoas leram`}</p>
            <SearchableList items={data} getText={({ name, branchName }) => `${name} ${branchName}`} searchLabel={t('Buscar por nome ou sede')}>
              {({ id, name, branchName, readAt }) => (
                <li key={id} className="px-4 py-2.5">
                  <p className="break-words font-medium leading-snug">{name}</p>
                  <p className="break-words text-sm text-muted-foreground">{[branchName, formatMoment(readAt)].filter(Boolean).join(', ')}</p>
                </li>
              )}
            </SearchableList>
          </div>
        )}
      </QuerySection>
    </QuestionDialog>
  );
}
