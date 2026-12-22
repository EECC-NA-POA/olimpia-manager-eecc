
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { WelcomePolicyBranchModal } from '@/components/auth/WelcomePolicyBranchModal';
import { EventSelection } from '@/components/auth/EventSelection';
import { toast } from "sonner";
import { hasPendingEventPage, takeReturnTo } from '@/lib/access/returnTo';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCanCreateEvents } from '@/hooks/useCanCreateEvents';
import { CreateEventDialog } from '@/components/events/CreateEventDialog';

export function EventSelectionContainer() {
  const { user, signOut, currentEventId } = useAuth();
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const { canCreateEvents } = useCanCreateEvents();

  const { data: needsBranchSelection } = useNeedsBranch(user?.id);

  if (!user) return null;

  // Recarrega tudo: o perfil guardado ainda está sem a sede
  const finishBranchChoice = () => {
    if (hasPendingEventPage()) window.location.assign(takeReturnTo()!);
    else window.location.reload();
  };

  if (needsBranchSelection) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 flex items-center justify-center p-4">
        <WelcomePolicyBranchModal
          onSignOut={signOut}
          onComplete={finishBranchChoice}
        />
      </div>
    );
  }

  const firstName = user.nome_completo?.split(' ')[0] || user.email?.split('@')[0] || 'Atleta';

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800">
      {/* Top nav bar */}
      <header className="sticky top-0 z-20 bg-emerald-950/80 backdrop-blur-md border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {currentEventId && (
              <Button asChild variant="ghost" className="-ml-3 px-3 text-white hover:bg-white/10 hover:text-white">
                <Link to="/dashboard">
                  <ArrowLeft className="mr-1 h-5 w-5" />
                  Voltar
                </Link>
              </Button>
            )}
            <img
              src="/lovable-uploads/EECC_marca_portugues_cores_RGB.png"
              alt="EECC"
              className="h-7 w-auto object-contain"
            />
            <span className="hidden text-sm font-semibold text-white sm:block">Olímpia Manager</span>
          </div>
          {canCreateEvents && (
            <Button
              size="sm"
              onClick={() => setCreateEventOpen(true)}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 h-9 gap-1.5 text-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar Evento
            </Button>
          )}
        </div>
      </header>

      {/* Hero */}
      <div className="max-w-4xl mx-auto px-4 pt-10 pb-6 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/10 mb-4 border border-white/20">
          <Trophy className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
          Olá, {firstName}!
        </h1>
        <p className="text-emerald-200 text-sm sm:text-base max-w-sm mx-auto">
          Escolha o evento que deseja acessar ou inscreva-se em um novo.
        </p>
      </div>

      {/* Card container */}
      <div className="max-w-4xl mx-auto px-4 pb-16">
        <div className="bg-white rounded-3xl shadow-2xl p-5 sm:p-8">
          <EventSelection />
        </div>
      </div>

      {createEventOpen && (
        <CreateEventDialog
          open={createEventOpen}
          onOpenChange={setCreateEventOpen}
          onEventCreated={() => toast.success("Evento criado com sucesso!")}
        />
      )}
    </div>
  );
}
