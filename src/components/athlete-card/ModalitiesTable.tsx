
import React from 'react';
import { ResponsiveTable, type ResponsiveColumn } from "@/components/ui/responsive-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { AthleteModality } from "@/lib/api";
import { UserCheck } from "lucide-react";

interface ModalitiesTableProps {
  modalidades: AthleteModality[];
  justifications: Record<string, string>;
  isUpdating: Record<string, boolean>;
  modalityStatuses: Record<string, string>;
  getStatusBadgeStyle: (status: string) => string;
  onJustificationChange: (modalityId: string, value: string) => void;
  onStatusChange: (modalityId: string, status: string) => void;
  readOnly?: boolean;
}

const getTipoInscricaoLabel = (tipo: string | null | undefined): string => {
  if (!tipo) return '';
  switch (tipo) {
    case 'organizador':
      return 'Organizador';
    case 'delegacao':
      return 'Delegação';
    default:
      return tipo;
  }
};

export const ModalitiesTable: React.FC<ModalitiesTableProps> = ({
  modalidades,
  justifications,
  isUpdating,
  modalityStatuses,
  getStatusBadgeStyle,
  onJustificationChange,
  onStatusChange,
  readOnly
}) => {
  const statusOf = (modalidade: AthleteModality) => modalityStatuses[modalidade.id] || modalidade.status;

  const columns: ResponsiveColumn<AthleteModality>[] = [
    { header: 'Modalidade', isTitle: true, cell: modalidade => modalidade.modalidade },
    {
      header: 'Status',
      cell: modalidade => (
        <Badge className={cn("capitalize", getStatusBadgeStyle(statusOf(modalidade)))}>
          {statusOf(modalidade)}
        </Badge>
      ),
    },
    {
      header: 'Inscrito por',
      cell: modalidade => modalidade.tipo_inscricao ? (
        <div className="flex items-center gap-1.5">
          <UserCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="text-sm">
            {modalidade.inscrito_por_nome || 'Usuário'}
            <Badge variant="outline" className="ml-1.5 text-xs">
              {getTipoInscricaoLabel(modalidade.tipo_inscricao)}
            </Badge>
          </span>
        </div>
      ) : (
        <span className="text-sm text-muted-foreground">Próprio atleta</span>
      ),
    },
    {
      header: 'Justificativa',
      stacked: true,
      cell: modalidade => (
        <Input
          placeholder="Justificativa para alteração"
          aria-label={`Justificativa para ${modalidade.modalidade}`}
          value={justifications[modalidade.id] || ''}
          onChange={(e) => onJustificationChange(modalidade.id, e.target.value)}
          disabled={!!readOnly}
        />
      ),
    },
    {
      header: 'Ações',
      stacked: true,
      cell: modalidade => (
        <Select
          value={statusOf(modalidade)}
          onValueChange={(value) => onStatusChange(modalidade.id, value)}
          disabled={!!readOnly || isUpdating[modalidade.id]}
        >
          <SelectTrigger
            aria-label={`Status de ${modalidade.modalidade}`}
            className={cn(
              "w-full md:w-[180px]",
              (!!readOnly || isUpdating[modalidade.id]) && "cursor-not-allowed opacity-50"
            )}
          >
            <SelectValue placeholder="Selecione o status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="confirmado">Confirmado</SelectItem>
            <SelectItem value="rejeitado">Rejeitado</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
          </SelectContent>
        </Select>
      ),
    },
  ];

  return <ResponsiveTable columns={columns} rows={modalidades} rowKey={modalidade => modalidade.id} />;
};
