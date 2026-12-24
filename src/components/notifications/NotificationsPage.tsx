import { useMemo, useState } from 'react';
import { NotificationCard } from '@/components/athlete/notifications/NotificationCard';
import { NotificationDetailDialog } from '@/components/athlete/notifications/NotificationDetailDialog';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Pager } from '@/components/dashboard/components/Pager';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/hooks/useNotifications';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { hasLoadFailed } from '@/lib/api/queryStatus';
import { toPlainText } from '@/lib/security/htmlSanitizer';
import { matchesSearch } from '@/lib/text';
import { t } from '@/i18n/t';

interface NotificationsPageProps {
  eventId: string;
  userId: string;
}

const PAGE_SIZE = 20;

/** Avisos que a pessoa recebeu, do mais novo para o mais antigo. O que já foi lido continua no lugar. */
export function NotificationsPage({ eventId, userId }: NotificationsPageProps) {
  const panel = useUrlPanel('aviso');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useNotifications({ eventId, userId });
  const { data: notifications } = query;

  const found = useMemo(() => {
    if (!search.trim()) return notifications ?? [];
    return (notifications ?? []).filter(({ titulo, mensagem, autor_nome }) =>
      matchesSearch(`${titulo} ${toPlainText(mensagem)} ${autor_nome}`, search)
    );
  }, [notifications, search]);

  if (hasLoadFailed(query)) return <ErrorState onRetry={() => query.refetch()} message={t('Não foi possível carregar as notificações')} />;
  if (!notifications) return <LoadingState />;
  if (notifications.length === 0) {
    return (
      <EmptyState
        title={t('Nenhum aviso por enquanto')}
        description={t('Quando a organização, a delegação ou o monitor mandar um aviso, ele aparece aqui.')}
      />
    );
  }

  const opened = notifications.find(({ id }) => id === panel.value) ?? null;
  const unreadCount = notifications.filter(({ lida }) => !lida).length;
  const totalPages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const goToPage = (target: number) => {
    setPage(target);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="max-w-3xl space-y-3">
      {unreadCount > 0 && <p className="font-semibold">{unreadCount === 1 ? t('1 não lida') : t`${unreadCount} não lidas`}</p>}
      {notifications.length > PAGE_SIZE && (
        <SearchInput label={t('Buscar aviso')} value={search} onChange={value => { setSearch(value); setPage(1); }} />
      )}
      {found.length === 0 ? (
        <EmptyState
          title={t('Nenhum aviso com essa palavra')}
          action={<Button variant="outline" onClick={() => setSearch('')}>{t('Limpar busca')}</Button>}
        />
      ) : (
        <ul className="border-t">
          {found.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(notification => (
            <li key={notification.id}>
              <NotificationCard notification={notification} onClick={() => panel.open(notification.id)} />
            </li>
          ))}
        </ul>
      )}
      <Pager page={currentPage} totalPages={totalPages} onChange={goToPage} />
      <NotificationDetailDialog notification={opened} userId={userId} isOpen={!!opened} onClose={panel.close} />
    </div>
  );
}
