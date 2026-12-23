import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { AccountsSection, NEW_ACCOUNT_PARAM } from '@/components/master/AccountsSection';
import { CreateAccountForm } from '@/components/master/CreateAccountForm';
import { EventRolesSection } from '@/components/master/EventRolesSection';
import { useSection } from '@/components/navigation/useSection';
import { useAuth } from '@/contexts/AuthContext';

export default function Master() {
  return (
    <RequireArea area="master">
      <MasterContent />
    </RequireArea>
  );
}

function MasterContent() {
  const { currentEventId } = useAuth();
  const [params] = useSearchParams();
  const section = useSection();
  const [formNumber, setFormNumber] = useState(0);

  // Perguntas em tela cheia
  if (params.has(NEW_ACCOUNT_PARAM)) {
    return (
      <div className="mx-auto w-full max-w-[560px] rounded-xl border bg-card p-4 md:p-6">
        <CreateAccountForm key={formNumber} onRestart={() => setFormNumber(number => number + 1)} />
      </div>
    );
  }

  return section === 'user-management' ? <AccountsSection /> : <EventRolesSection eventId={currentEventId!} />;
}
