
import { formatToCurrency } from "@/utils/formatters";
import { useQuery } from "@tanstack/react-query";
import { differenceInYears } from "date-fns";
import { ErrorState } from "@/components/dashboard/components/ErrorState";
import { getPaymentStatusDisplay, isCancelledEnrollment } from "@/lib/athleteStatus";
import { supabase } from "@/lib/supabase";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/ui/responsive-table";
import { parseDateOnly } from "@/lib/dates";

interface Dependent {
  id: string;
  nome_completo: string;
  data_nascimento: string;
  modalidades: string[];
  /** A taxa é uma por dependente no evento, não por modalidade */
  valor: number;
  isento: boolean;
  status_pagamento: string;
}

interface DependentsTableProps {
  userId: string;
  eventId: string;
}

const calculateAge = (birthDate: string): string => {
  const date = parseDateOnly(birthDate);
  return date ? `${differenceInYears(new Date(), date)} anos` : '-';
};

const COLUMNS: ResponsiveColumn<Dependent>[] = [
  { header: 'Nome', isTitle: true, cell: dependent => dependent.nome_completo },
  { header: 'Idade', cell: dependent => calculateAge(dependent.data_nascimento) },
  {
    header: 'Modalidades',
    stacked: true,
    cell: dependent => (
      <ul className="list-inside list-disc">
        {dependent.modalidades.map((nome, index) => <li key={index}>{nome}</li>)}
      </ul>
    ),
  },
  {
    header: 'Pagamento',
    cell: dependent => getPaymentStatusDisplay(dependent.isento ? 'isento' : dependent.status_pagamento).label,
  },
  {
    header: 'Taxa',
    className: 'text-right',
    cell: dependent => dependent.isento
      ? <span className="text-gray-600">Isento</span>
      : formatToCurrency(dependent.valor),
  },
];

export function DependentsTable({ userId, eventId }: DependentsTableProps) {
  const queryKey = ['dependents', userId, eventId];
  
  const { data: dependents, isLoading, isLoadingError, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('usuarios')
        .select(`
          id,
          nome_completo,
          data_nascimento,
          inscricoes_modalidades!inner (
            modalidade:modalidades (
              nome
            ),
            evento_id,
            status,
            modalidade_id
          ),
          pagamentos!inner (
            status,
            valor,
            isento,
            taxa_inscricao:taxas_inscricao (
              valor,
              isento
            )
          )
        `)
        .eq('usuario_registrador_id', userId)
        .eq('inscricoes_modalidades.evento_id', eventId)
        .eq('pagamentos.evento_id', eventId);

      if (error) {
        console.error('Error fetching dependents:', error);
        throw error;
      }

      // Transform the data to match our needs
      return (data || []).map((dependent: any): Dependent => ({
        id: dependent.id,
        nome_completo: dependent.nome_completo,
        data_nascimento: dependent.data_nascimento,
        modalidades: dependent.inscricoes_modalidades
          .filter((inscricao: any) => !isCancelledEnrollment(inscricao.status))
          .map((inscricao: any) => inscricao.modalidade.nome),
        valor: dependent.pagamentos[0]?.valor || dependent.pagamentos[0]?.taxa_inscricao?.valor || 0,
        isento: dependent.pagamentos[0]?.isento || dependent.pagamentos[0]?.status === 'isento' || dependent.pagamentos[0]?.taxa_inscricao?.isento || false,
        status_pagamento: dependent.pagamentos[0]?.status || 'pendente'
      }));
    },
    enabled: !!userId && !!eventId
  });

  if (isLoadingError) {
    return <ErrorState compact message="Não foi possível carregar os dependentes" onRetry={() => refetch()} />;
  }
  if (isLoading || !dependents?.length) return null;

  const amountDue = dependents
    .filter(dependent => !dependent.isento && dependent.status_pagamento !== 'confirmado')
    .reduce((total, dependent) => total + dependent.valor, 0);

  return (
    <div>
      <ResponsiveTable columns={COLUMNS} rows={dependents} rowKey={dependent => dependent.id} />
      {amountDue > 0 && (
        <p className="mt-4 flex justify-between gap-4 text-sm md:justify-end">
          <span className="font-semibold">Total a pagar:</span>
          <span>{formatToCurrency(amountDue)}</span>
        </p>
      )}
    </div>
  );
}

// Export the query key for external use
export const DEPENDENTS_QUERY_KEY = (userId: string, eventId: string) => ['dependents', userId, eventId];
