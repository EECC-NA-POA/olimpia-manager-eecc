import { ResponsiveTable, type ResponsiveColumn } from "@/components/ui/responsive-table";
import { EnrollmentTableProps } from "../types/enrollmentTypes";

const COLUMNS: ResponsiveColumn<EnrollmentTableProps["users"][number]>[] = [
  { header: "Nome", cell: user => user.nome_atleta, className: "font-medium", isTitle: true },
  { header: "Documento", cell: user => `${user.tipo_documento}: ${user.numero_documento}` },
  { header: "Contato", cell: user => user.telefone },
  { header: "Email", cell: user => <span className="break-all">{user.email}</span> },
  { header: "Filial", cell: user => user.filial },
];

export const EnrollmentTable = ({ users }: EnrollmentTableProps) => (
  <div className="mt-4 md:overflow-hidden md:rounded-lg md:border">
    <ResponsiveTable
      columns={COLUMNS}
      rows={users}
      rowKey={(user, index) => `${user.numero_documento}-${index}`}
      tableClassName="print-table"
      headerClassName="bg-olimpics-green-primary/5"
      printAsTable
    />
  </div>
);
