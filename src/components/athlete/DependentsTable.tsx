
import { formatToCurrency } from "@/utils/formatters";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInYears } from "date-fns";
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
    header: 'Status do Pagamento',
    cell: dependent => dependent.status_pagamento === 'confirmado'
      ? <span className="text-green-700">Confirmado</span>
      : <span className="text-red-600">Pendente</span>,
  },
  {
    header: 'Taxa de Inscrição',
    className: 'text-right',
    cell: dependent => dependent.isento
      ? <span className="text-gray-600">Isento</span>
      : formatToCurrency(dependent.valor),
  },
];

export function DependentsTable({ userId, eventId }: DependentsTableProps) {
  const queryKey = ['dependents', userId, eventId];
  
  const { data: dependents, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      console.log('Fetching dependents for user:', userId, 'event:', eventId);
      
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
        modalidades: dependent.inscricoes_modalidades.map((inscricao: any) => inscricao.modalidade.nome),
        valor: dependent.pagamentos[0]?.taxa_inscricao?.valor || 0,
        isento: dependent.pagamentos[0]?.taxa_inscricao?.isento || false,
        status_pagamento: dependent.pagamentos[0]?.status || 'pendente'
      }));
    },
    enabled: !!userId && !!eventId
  });

  if (isLoading || !dependents?.length) {
    return null;
  }

  const amountDue = dependents
    .filter(dependent => !dependent.isento && dependent.status_pagamento !== 'confirmado')
    .reduce((total, dependent) => total + dependent.valor, 0);

  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold mb-4">Dependentes Registrados</h3>
      <ResponsiveTable columns={COLUMNS} rows={dependents} rowKey={dependent => dependent.id} />
      <p className="mt-4 flex justify-between gap-4 text-sm md:justify-end">
        <span className="font-semibold">Total a pagar:</span>
        <span>{formatToCurrency(amountDue)}</span>
      </p>
    </div>
  );
}

// Export the query key for external use
export const DEPENDENTS_QUERY_KEY = (userId: string, eventId: string) => ['dependents', userId, eventId];
