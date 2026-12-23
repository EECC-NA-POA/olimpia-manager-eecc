
export interface AthleteModality {
  id: string;
  modalidade: string;
  status: string;
  justificativa_status: string;
  inscrito_por?: string | null;
  tipo_inscricao?: 'organizador' | 'delegacao' | null;
  inscrito_por_nome?: string | null;
}

export interface AthleteManagement {
  id: string;
  nome_atleta: string;
  email: string;
  telefone: string;
  tipo_documento: string;
  numero_documento: string;
  genero: string;
  numero_identificador?: string;
  status_confirmacao: boolean;
  filial_id: string;
  filial_nome: string;
  status_pagamento: 'pendente' | 'confirmado' | 'cancelado' | 'isento';
  usuario_registrador_id?: string;
  registrador_nome?: string;
  registrador_email?: string;
  modalidades: AthleteModality[];
  evento_id: string;
  /** Quando entrou no evento */
  registeredAt?: string;
  /** Público Geral: só assiste, não escolhe modalidade. Sem valor quando o banco não mostra a esta conta */
  isAudience?: boolean;
}

export interface Event {
  id: string;
  nome: string;
  descricao?: string;
  data_inicio?: string;
  data_fim?: string;
  local?: string;
  status?: string;
  has_scores?: boolean;
  has_attendance?: boolean;
}

export interface Branch {
  id: string;
  nome: string;
  cidade: string;
  estado: string;
}

/** Valores de uma sede no evento. A view pode mandar o número como texto */
export interface BranchMoney {
  filial_id: string;
  valor_total_pago: number;
  valor_total_pendente: number;
}
