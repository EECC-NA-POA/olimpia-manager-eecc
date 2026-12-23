import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Shield, UserPlus } from 'lucide-react';
import { RequireArea } from '@/components/auth/RequireArea';
import { SECTION_PARAM } from '@/components/event-management/scoring-rules/setupLink';
import { AccountsSection, NEW_ACCOUNT_PARAM } from '@/components/master/AccountsSection';
import { CreateAccountForm } from '@/components/master/CreateAccountForm';
import { EventRolesSection } from '@/components/master/EventRolesSection';
import { SectionTabs, type Section } from '@/components/ui/section-tabs';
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
  // Na URL: recarregar ou voltar não perde a seção
  const [params, setParams] = useSearchParams();
  const [formNumber, setFormNumber] = useState(0);

  // Perguntas em tela cheia, sem o menu das seções em cima
  if (params.has(NEW_ACCOUNT_PARAM)) {
    return (
      <div className="mx-auto w-full max-w-[560px] rounded-xl border bg-card p-4 md:p-6">
        <CreateAccountForm key={formNumber} onRestart={() => setFormNumber(number => number + 1)} />
      </div>
    );
  }

  const sections: Section[] = [
    { value: 'user-profiles', label: 'Papéis no evento', icon: Shield, content: <EventRolesSection eventId={currentEventId!} /> },
    { value: 'user-management', label: 'Contas', icon: UserPlus, content: <AccountsSection /> },
  ];
  const requestedSection = params.get(SECTION_PARAM);
  const activeSection = sections.some(({ value }) => value === requestedSection) ? requestedSection! : 'user-profiles';

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-4 md:pb-6">
      <h1 className="font-display text-3xl font-bold">Master</h1>
      <SectionTabs
        sections={sections}
        value={activeSection}
        onValueChange={section => setParams({ [SECTION_PARAM]: section }, { replace: true })}
        listClassName="mb-2 grid w-full grid-cols-2"
      />
    </div>
  );
}
