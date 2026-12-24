import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ROLE_GROUPS } from '@/lib/access/roles';
import { EnrollmentFees } from './EnrollmentFees';
import { useEventProfiles } from './hooks/useProfilesData';
import { TeamRoles } from './TeamRoles';
import { t } from '@/i18n/t';

/** Na ordem em que aparecem */
const ENROLLMENT_CODES: string[] = [...ROLE_GROUPS.atleta, ...ROLE_GROUPS.publico];

export function EventProfilesSection({ eventId }: { eventId: string }) {
  return (
    <QuerySection query={useEventProfiles(eventId)} errorMessage={t('Não foi possível carregar as taxas e os papéis')}>
      {profiles => (
        <div className="space-y-8">
          <EnrollmentFees
            eventId={eventId}
            profiles={ENROLLMENT_CODES.flatMap(code => profiles.filter(({ perfis_tipo }) => perfis_tipo.codigo === code))}
          />
          <TeamRoles
            eventId={eventId}
            profiles={profiles}
            teamProfiles={profiles.filter(({ perfis_tipo }) => !ENROLLMENT_CODES.includes(perfis_tipo.codigo))}
          />
        </div>
      )}
    </QuerySection>
  );
}
