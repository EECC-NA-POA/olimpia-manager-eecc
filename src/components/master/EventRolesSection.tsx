import { useState } from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { useEventProfiles } from '@/components/event-management/event-profiles/hooks/useProfilesData';
import type { Profile } from '@/components/event-management/event-profiles/types';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { useEventPeople } from '@/hooks/useEventPeople';
import { ActionError } from '@/lib/api/actionErrors';
import type { EventPerson } from '@/lib/api/eventPeople';
import { formatPhone } from '@/lib/masks';
import { matchesSearch } from '@/lib/text';
import { EventRolesDialog } from './EventRolesDialog';
import { bit, rich, t, tSaved } from '@/i18n/t';

/** Dar e tirar papéis de quem entrou no evento */
export function EventRolesSection({ eventId }: { eventId: string }) {
  const roles = useEventProfiles(eventId);
  const people = useEventPeople(eventId);

  if (people.error instanceof ActionError) {
    return (
      <FormAlert message={people.error.message}>
        <Button variant="outline" className="bg-background" onClick={() => people.refetch()}>{t('Tentar novamente')}</Button>
      </FormAlert>
    );
  }

  return (
    <QuerySection query={roles} errorMessage={t('Não foi possível carregar os papéis deste evento')}>
      {eventRoles => (
        <QuerySection query={people} errorMessage={t('Não foi possível carregar as pessoas e os papéis delas')}>
          {everyone => <PeopleList eventId={eventId} people={everyone} roles={eventRoles} />}
        </QuerySection>
      )}
    </QuerySection>
  );
}

function PeopleList({ eventId, people, roles }: { eventId: string; people: EventPerson[]; roles: Profile[] }) {
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const describeRoles = ({ roleIds }: EventPerson) =>
    roles.filter(({ id }) => roleIds.includes(id)).map(({ nome }) => tSaved(nome)).join(', ') || t('Nenhum papel');

  const found = people
    .filter(person => matchesSearch(`${person.name} ${person.email} ${describeRoles(person)}`, search))
    .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'));
  const openPerson = people.find(({ id }) => id === openId);

  if (people.length === 0) {
    return <EmptyState title={t('Ninguém entrou neste evento ainda')} description={t('Quem fizer a inscrição aparece aqui, e você pode dar um papel a ela.')} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 md:flex md:items-center md:justify-between md:gap-4 md:space-y-0">
        <p className="text-base">
          {rich`${<strong>{people.length}</strong>} ${people.length === 1 ? bit`pessoa` : bit`pessoas`} neste evento. Toque em uma para mudar os papéis.`}
        </p>
        <div className="md:w-96">
          <SearchInput value={search} onChange={setSearch} label={t('Nome, e-mail ou papel')} />
        </div>
      </div>

      {found.length === 0 ? (
        <EmptyState title={t('Ninguém encontrado')} description={t('Só aparece aqui quem já entrou neste evento.')} />
      ) : (
        <RowList
          key={search}
          pageSize={20}
          label={t('Pessoas do evento')}
          gridClassName="md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]"
          rows={found}
          rowKey={({ id }) => id}
          onPick={({ id }) => setOpenId(id)}
          columns={[
            { header: t('Nome'), cell: ({ name }) => name },
            { header: t('Papéis'), cell: describeRoles, className: 'md:text-base md:text-foreground' },
            {
              header: t('Contato'),
              className: 'hidden md:block',
              cell: ({ email, phone }) => <><span className="block truncate">{email}</span>{formatPhone(phone)}</>,
            },
          ]}
        />
      )}

      {openPerson && (
        <EventRolesDialog eventId={eventId} person={openPerson} roles={roles} onClose={() => setOpenId(null)} />
      )}
    </div>
  );
}
