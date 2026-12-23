import { useState } from 'react';
import { FormAlert } from '@/components/auth/FormAlert';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { Pager } from '@/components/dashboard/components/Pager';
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

const PEOPLE_PER_PAGE = 20;

/** Dar e tirar papéis de quem entrou no evento */
export function EventRolesSection({ eventId }: { eventId: string }) {
  const roles = useEventProfiles(eventId);
  const people = useEventPeople(eventId);

  if (people.error instanceof ActionError) {
    return (
      <FormAlert message={people.error.message}>
        <Button variant="outline" className="bg-background" onClick={() => people.refetch()}>Tentar novamente</Button>
      </FormAlert>
    );
  }

  return (
    <QuerySection query={roles} errorMessage="Não foi possível carregar os papéis deste evento">
      {eventRoles => (
        <QuerySection query={people} errorMessage="Não foi possível carregar as pessoas e os papéis delas">
          {everyone => <PeopleList eventId={eventId} people={everyone} roles={eventRoles} />}
        </QuerySection>
      )}
    </QuerySection>
  );
}

function PeopleList({ eventId, people, roles }: { eventId: string; people: EventPerson[]; roles: Profile[] }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const describeRoles = ({ roleIds }: EventPerson) =>
    roles.filter(({ id }) => roleIds.includes(id)).map(({ nome }) => nome).join(', ') || 'Nenhum papel';

  const found = people
    .filter(person => matchesSearch(`${person.name} ${person.email} ${describeRoles(person)}`, search))
    .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'));
  const totalPages = Math.ceil(found.length / PEOPLE_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const openPerson = people.find(({ id }) => id === openId);

  if (people.length === 0) {
    return <EmptyState title="Ninguém entrou neste evento ainda" description="Quem fizer a inscrição aparece aqui, e você pode dar um papel a ela." />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 md:flex md:items-center md:justify-between md:gap-4 md:space-y-0">
        <p className="text-base">
          <strong>{people.length}</strong> {people.length === 1 ? 'pessoa' : 'pessoas'} neste evento. Toque em uma para mudar os papéis.
        </p>
        <div className="md:w-96">
          <SearchInput
            value={search}
            onChange={text => { setSearch(text); setPage(1); }}
            label="Buscar por nome, e-mail ou papel"
          />
        </div>
      </div>

      {found.length === 0 ? (
        <EmptyState title="Ninguém encontrado" description="Só aparece aqui quem já entrou neste evento." />
      ) : (
        <RowList
          label="Pessoas do evento"
          gridClassName="md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]"
          rows={found.slice((currentPage - 1) * PEOPLE_PER_PAGE, currentPage * PEOPLE_PER_PAGE)}
          rowKey={({ id }) => id}
          onPick={({ id }) => setOpenId(id)}
          columns={[
            { header: 'Nome', cell: ({ name }) => name },
            { header: 'Papéis', cell: describeRoles, className: 'md:text-base md:text-foreground' },
            {
              header: 'Contato',
              className: 'hidden md:block',
              cell: ({ email, phone }) => <><span className="block truncate">{email}</span>{formatPhone(phone)}</>,
            },
          ]}
        />
      )}
      <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />

      {openPerson && (
        <EventRolesDialog eventId={eventId} person={openPerson} roles={roles} onClose={() => setOpenId(null)} />
      )}
    </div>
  );
}
