
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { LogOut, History, ChevronDown, ChevronUp, Zap } from "lucide-react";
import { LoadingImage } from "@/components/ui/loading-image";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { EventCard } from "./event-selection/EventCard";
import { EnrollmentDialog } from "./event-selection/EnrollmentDialog";
import { useEventQuery, type EnrollmentOption } from "./event-selection/useEventQuery";
import { getEnrollmentStatus } from "@/lib/eventEnrollment";
import { useEventRegistration } from "./event-selection/useEventRegistration";
import { ErrorState } from "@/components/dashboard/components/ErrorState";
import { takeReturnTo } from "@/lib/access/returnTo";
import { toast } from "sonner";

export const EventSelection = () => {
  const navigate = useNavigate();
  const { user, signOut, currentEventId, setCurrentEventId, reloadProfile } = useAuth();
  const [enrollingEventId, setEnrollingEventId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const { data: events = [], isLoading, isLoadingError, refetch } = useEventQuery(user?.id, true);
  const registerEventMutation = useEventRegistration(user?.id);

  // Separate active vs historical
  const isFinished = (event: { status_evento: string }) => getEnrollmentStatus(event) === 'event_closed';
  const activeEvents = events.filter(event => !isFinished(event));
  const historicalEvents = events.filter(event => isFinished(event) && event.canAccess);

  const enrollingEvent = events.find(event => event.id === enrollingEventId);

  const openEvent = (eventId: string) => {
    setCurrentEventId(eventId);
    navigate(takeReturnTo() ?? '/dashboard');
  };

  const handleEnroll = async (eventId: string, option: EnrollmentOption) => {
    await registerEventMutation.mutateAsync({ eventId, option });
    toast.success('Inscrição feita! Bem-vindo ao evento.');
    reloadProfile(); // a inscrição deu um papel novo, talvez no evento já aberto
    openEvent(eventId);
  };

  const handleExit = async () => {
    await signOut();
    toast.success('Você saiu da sua conta.');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingImage text="Carregando eventos..." />
      </div>
    );
  }

  if (isLoadingError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar os eventos" />;
  }

  const hasNoEvents = activeEvents.length === 0 && historicalEvents.length === 0;

  return (
    <div className="space-y-8">
      {/* ── ACTIVE EVENTS ── */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Zap className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <h2 className="text-base font-bold text-gray-800">Eventos Disponíveis</h2>
          {activeEvents.length > 0 && (
            <span className="ml-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">
              {activeEvents.length}
            </span>
          )}
        </div>

        {activeEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-gray-500 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50">
            <Zap className="w-10 h-10 mb-3 text-gray-300" />
            <p className="text-sm font-medium text-gray-500">Nenhum evento ativo no momento</p>
            <p className="text-xs mt-1 text-gray-500 max-w-xs">
              Novos eventos serão exibidos aqui quando estiverem com inscrições abertas.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeEvents.map((event: any) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isCurrent={event.id === currentEventId}
                  onAccess={() => openEvent(event.id)}
                  onRegister={() => setEnrollingEventId(event.id)}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* ── HISTORICAL EVENTS (collapsible) ── */}
      {historicalEvents.length > 0 && (
        <section>
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors group w-full"
          >
            <History className="w-4 h-4 flex-shrink-0" />
            <span>Meu histórico de eventos</span>
            <span className="text-xs font-medium text-gray-500 bg-gray-100 rounded-full px-2 py-0.5 ml-0.5">
              {historicalEvents.length}
            </span>
            <span className="ml-auto">
              {showHistory ? (
                <ChevronUp className="w-4 h-4 text-gray-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-500" />
              )}
            </span>
          </button>

          {showHistory && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {historicalEvents.map((event: any) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isCurrent={event.id === currentEventId}
                  onAccess={() => openEvent(event.id)}
                  onRegister={() => setEnrollingEventId(event.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── NO EVENTS AT ALL ── */}
      {hasNoEvents && (
        <div className="flex flex-col items-center justify-center py-12 text-center text-gray-500">
          <p className="text-sm">Nenhum evento disponível no momento.</p>
        </div>
      )}

      {enrollingEvent && (
        <EnrollmentDialog
          eventName={enrollingEvent.nome}
          options={enrollingEvent.enrollmentOptions}
          onConfirm={option => handleEnroll(enrollingEvent.id, option)}
          onClose={() => setEnrollingEventId(null)}
        />
      )}

      {/* ── LOGOUT ── */}
      <div className="flex justify-center pt-2">
        <Button
          onClick={handleExit}
          variant="ghost"
          size="sm"
          className="flex items-center gap-2 text-gray-500 hover:text-gray-600"
        >
          <LogOut className="w-4 h-4" />
          Sair da conta
        </Button>
      </div>
    </div>
  );
};
