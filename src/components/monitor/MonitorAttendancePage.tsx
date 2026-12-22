
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Calendar, Clock, ChevronRight, AlertTriangle, Trash2, User } from "lucide-react";
import { useMonitorModalities } from "@/hooks/useMonitorModalities";
import { useAllMonitorSessions } from "@/hooks/useAllMonitorSessions";
import { useEventSessions } from "@/hooks/useEventSessions";
import { useUserRoleCheck } from "@/hooks/useUserRoleCheck";
import { useMonitorMutations } from "@/hooks/useMonitorMutations";
import { useAuth } from "@/contexts/AuthContext";
import { MonitorSession } from "@/hooks/useMonitorSessions";
import { LoadingImage } from "@/components/ui/loading-image";
import AttendanceCreationDialog from './AttendanceCreationDialog';
import EditAttendanceDialog from './EditAttendanceDialog';
import AttendanceSessionDetail from './AttendanceSessionDetail';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

/* ── helpers ─────────────────────────────────────────────── */

function SessionRow({
  session,
  isOrganizer,
  onView,
  onEdit,
  onDelete,
}: {
  session: MonitorSession;
  isOrganizer: boolean;
  onView: (id: string) => void;
  onEdit: (s: MonitorSession) => void;
  onDelete: (s: MonitorSession) => void;
}) {
  const hasObs = !!session.observacoes?.trim();
  const timeStr = format(new Date(session.data_hora_inicio), "HH:mm", { locale: ptBR });
  const endTime = session.data_hora_fim
    ? format(new Date(session.data_hora_fim), "HH:mm", { locale: ptBR })
    : null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 transition-colors sm:flex-nowrap cursor-pointer hover:bg-muted/40 group",
        hasObs && "border-amber-200 bg-amber-50/40"
      )}
      onClick={() => onView(session.id)}
    >
      {/* Date pill */}
      <div className="flex-shrink-0 text-center w-14 rounded-lg bg-olimpics-green-primary/10 border border-olimpics-green-primary/20 py-1.5 px-1">
        <p className="text-xs font-semibold text-olimpics-green-primary uppercase leading-none">
          {format(new Date(session.data_hora_inicio), "MMM", { locale: ptBR })}
        </p>
        <p className="text-lg font-bold text-olimpics-green-primary leading-none mt-0.5">
          {format(new Date(session.data_hora_inicio), "dd")}
        </p>
      </div>

      {/* Main info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">
          {session.descricao || "Chamada"}
        </p>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {timeStr}{endTime && ` – ${endTime}`}
          </span>
          <span className="hidden text-border sm:inline">•</span>
          <span className="sm:max-w-[140px] sm:truncate">
            {session.modalidade_representantes.modalidades.nome}
          </span>
        </div>
        {session.criador_nome && (
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
            <User className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{session.criador_nome}</span>
          </p>
        )}
        {hasObs && (
          <p className="text-xs text-amber-700 mt-0.5 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{session.observacoes}</span>
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex w-full flex-shrink-0 items-center justify-end gap-1.5 border-t pt-1 sm:w-auto sm:border-0 sm:pt-0" onClick={e => e.stopPropagation()}>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-3 text-sm text-muted-foreground hover:text-foreground sm:px-2 sm:text-xs"
          onClick={() => onEdit(session)}
        >
          Editar
        </Button>
        {isOrganizer && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 min-w-[var(--tap-min)] p-0 text-muted-foreground hover:text-destructive"
            aria-label="Excluir chamada"
            onClick={() => onDelete(session)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
      </div>
    </div>
  );
}

/* ── main component ──────────────────────────────────────── */

export default function MonitorAttendancePage() {
  const [modFiltro, setModFiltro] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState<MonitorSession | null>(null);
  const [detailSessionId, setDetailSessionId] = useState<string | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<MonitorSession | null>(null);

  const { user, currentEventId } = useAuth();
  const { data: roleData } = useUserRoleCheck(user?.id ?? '', currentEventId ?? '');
  const isOrganizer = roleData?.isOrganizer ?? false;

  const { deleteSession } = useMonitorMutations();

  const { data: modalities, isLoading: modalitiesLoading } = useMonitorModalities();
  const { data: monitorSessions, isLoading: monitorSessionsLoading } = useAllMonitorSessions();
  const { data: eventSessions, isLoading: eventSessionsLoading } = useEventSessions();

  const sessionsLoading = isOrganizer ? eventSessionsLoading : monitorSessionsLoading;
  const rawSessions = isOrganizer ? (eventSessions ?? []) : (monitorSessions ?? []);

  /* ── detail view ── */
  if (detailSessionId) {
    return (
      <AttendanceSessionDetail
        sessionId={detailSessionId}
        onBack={() => setDetailSessionId(null)}
      />
    );
  }

  /* ── loading ── */
  if (modalitiesLoading || sessionsLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingImage text="Carregando chamadas..." />
      </div>
    );
  }

  const validModalities = (modalities ?? []).filter(m => m.modalidades?.nome);

  /* ── no modalities (only block for non-organizers) ── */
  if (!isOrganizer && validModalities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Calendar className="h-12 w-12 text-muted-foreground/40 mb-4" />
        <p className="text-sm font-medium text-foreground">Nenhuma modalidade atribuída</p>
        <p className="text-xs text-muted-foreground mt-1">
          Você ainda não está registrado como monitor de nenhuma modalidade neste evento.
        </p>
      </div>
    );
  }

  /* ── selected modality for dialog (only relevant if user is also a monitor) ── */
  const selectedMod = modFiltro !== "all"
    ? validModalities.find(m => m.id === modFiltro)
    : validModalities[0];

  /* ── filter sessions ── */
  const sessions = rawSessions.filter(s => {
    if (modFiltro === "all") return true;
    return validModalities.find(
      m => m.id === modFiltro &&
        m.modalidades.nome === s.modalidade_representantes.modalidades.nome
    );
  });

  const handleDeleteConfirm = async () => {
    if (!sessionToDelete) return;
    await deleteSession.mutateAsync(sessionToDelete.id);
    setSessionToDelete(null);
  };

  return (
    <div className="space-y-4 max-w-full">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Modality filter */}
        {validModalities.length > 1 && (
          <Select value={modFiltro} onValueChange={setModFiltro}>
            <SelectTrigger className="w-full text-sm sm:w-56">
              <SelectValue placeholder="Todas as modalidades" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as modalidades</SelectItem>
              {validModalities.map(m => (
                <SelectItem key={m.id} value={m.id}>{m.modalidades.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {validModalities.length > 0 && (
          <div className="sm:ml-auto">
            <Button
              onClick={() => setShowCreate(true)}
              className="bg-olimpics-green-primary hover:bg-olimpics-green-secondary w-full sm:w-auto"
              size="sm"
            >
              <Plus className="h-4 w-4 mr-2" />
              Nova Chamada
            </Button>
          </div>
        )}
      </div>

      {/* Session list */}
      {sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-14 text-center">
          <Calendar className="h-10 w-10 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-foreground">Nenhuma chamada ainda</p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            {modFiltro === "all"
              ? "Nenhuma chamada registrada neste evento ainda."
              : "Não há chamadas para esta modalidade."}
          </p>
          {validModalities.length > 0 && (
            <Button
              size="sm"
              onClick={() => setShowCreate(true)}
              className="bg-olimpics-green-primary hover:bg-olimpics-green-secondary"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Criar Chamada
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground px-1">
            {sessions.length} chamada{sessions.length !== 1 ? "s" : ""} encontrada{sessions.length !== 1 ? "s" : ""}
          </p>
          {sessions.map(s => (
            <SessionRow
              key={s.id}
              session={s}
              isOrganizer={isOrganizer}
              onView={setDetailSessionId}
              onEdit={s => { setSessionToEdit(s); setShowEdit(true); }}
              onDelete={setSessionToDelete}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <AttendanceCreationDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        modalidadeRepId={selectedMod?.id ?? null}
        modalityName={selectedMod?.modalidades.nome ?? ""}
      />

      {sessionToEdit && (
        <EditAttendanceDialog
          open={showEdit}
          onOpenChange={setShowEdit}
          session={sessionToEdit}
        />
      )}

      {/* Confirmação de exclusão */}
      <AlertDialog open={!!sessionToDelete} onOpenChange={open => !open && setSessionToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir chamada?</AlertDialogTitle>
            <AlertDialogDescription>
              A chamada <strong>{sessionToDelete?.descricao || "selecionada"}</strong> e todas as
              presenças registradas nela serão excluídas permanentemente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteConfirm}
              disabled={deleteSession.isPending}
            >
              {deleteSession.isPending ? "Excluindo…" : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
