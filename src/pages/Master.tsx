import { useAuth } from '@/contexts/AuthContext';
import { RequireArea } from '@/components/auth/RequireArea';
import { UserManagementSection } from '@/components/administration/user-management/UserManagementSection';
import { UserProfilesManagementSection } from '@/components/event-management/user-profiles/UserProfilesManagementSection';
import { useSection } from '@/components/navigation/useSection';

export default function Master() {
  return (
    <RequireArea area="master">
      <MasterContent />
    </RequireArea>
  );
}

function MasterContent() {
  const { currentEventId } = useAuth();
  const Section = useSection() === 'user-management' ? UserManagementSection : UserProfilesManagementSection;
  return <Section eventId={currentEventId || ''} />;
}
