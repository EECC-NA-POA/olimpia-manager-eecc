import { useState } from 'react';
import { NotificationCard } from '@/components/athlete/notifications/NotificationCard';
import { NotificationDetailDialog } from '@/components/athlete/notifications/NotificationDetailDialog';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNotifications } from '@/hooks/useNotifications';
import { matchesSearch } from '@/lib/text';
import type { Notification } from '@/types/notifications';

/** Com menos que isso, achar com os olhos é mais rápido que digitar */
const SEARCH_FROM = 6;

interface NotificationsPageProps {
  eventId: string;
  userId: string;
}

export function NotificationsPage({ eventId, userId }: NotificationsPageProps) {
  const [opened, setOpened] = useState<Notification | null>(null);
  const [search, setSearch] = useState('');
  const query = useNotifications({ eventId, userId });

  return (
    <>
      <QuerySection query={query} errorMessage="Não foi possível carregar as notificações">
        {all => {
          const found = all.filter(({ titulo, mensagem, autor_nome }) => matchesSearch([titulo, mensagem, autor_nome].join(' '), search));
          const unread = found.filter(({ lida }) => !lida);
          return (
            <Tabs defaultValue="unread" className="max-w-4xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <TabsList aria-label="Quais notificações">
                  <TabsTrigger value="unread" count={unread.length}>Não lidas</TabsTrigger>
                  <TabsTrigger value="all" count={found.length}>Todas</TabsTrigger>
                </TabsList>
                {all.length > SEARCH_FROM && (
                  <div className="sm:w-80"><SearchInput label="Buscar notificação" value={search} onChange={setSearch} /></div>
                )}
              </div>
              <TabsContent value="unread">
                <List notifications={unread} emptyTitle={search ? 'Nenhuma notificação encontrada' : 'Você já leu tudo'} onOpen={setOpened} />
              </TabsContent>
              <TabsContent value="all">
                <List notifications={found} emptyTitle={search ? 'Nenhuma notificação encontrada' : 'Nenhuma notificação neste evento'} onOpen={setOpened} />
              </TabsContent>
            </Tabs>
          );
        }}
      </QuerySection>

      <NotificationDetailDialog notification={opened} userId={userId} isOpen={!!opened} onClose={() => setOpened(null)} />
    </>
  );
}

interface ListProps {
  notifications: Notification[];
  emptyTitle: string;
  onOpen: (notification: Notification) => void;
}

const List = ({ notifications, emptyTitle, onOpen }: ListProps) => notifications.length === 0 ? <EmptyState title={emptyTitle} /> : (
  <div className="space-y-3">
    {notifications.map(notification => (
      <NotificationCard key={notification.id} notification={notification} onClick={() => onOpen(notification)} />
    ))}
  </div>
);
