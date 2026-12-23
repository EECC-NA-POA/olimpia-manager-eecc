import { useState } from 'react';
import { RequireArea } from '@/components/auth/RequireArea';
import { AccountsSection, NEW_ACCOUNT_PARAM } from '@/components/master/AccountsSection';
import { CreateAccountForm } from '@/components/master/CreateAccountForm';
import { EventRolesSection } from '@/components/master/EventRolesSection';
import { useSection } from '@/components/navigation/useSection';
import { useAuth } from '@/contexts/AuthContext';
import { useUrlPanel } from '@/hooks/useUrlPanel';

export default function Master() {
  return (
    <RequireArea area="master">
      <MasterContent />
    </RequireArea>
  );
}

function MasterContent() {
  const { currentEventId } = useAuth();
  const creation = useUrlPanel(NEW_ACCOUNT_PARAM);
  const section = useSection();
  const [formNumber, setFormNumber] = useState(0);

  // Perguntas em tela cheia
  if (creation.value) {
    return (
      <div className="w-full max-w-[560px] rounded-xl border bg-card p-4 max-lg:mx-auto md:p-6">
        <CreateAccountForm key={formNumber} onLeave={creation.close} onRestart={() => setFormNumber(number => number + 1)} />
      </div>
    );
  }

  return section === 'user-management' ? <AccountsSection /> : <EventRolesSection eventId={currentEventId!} />;
}
