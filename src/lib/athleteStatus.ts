/** Situação do pagamento e da inscrição em modalidade, nas palavras que o atleta lê. */
interface StatusDisplay {
  label: string;
  className: string;
}

const TONES = {
  success: 'bg-green-100 text-green-800',
  waiting: 'bg-yellow-100 text-yellow-800',
  info: 'bg-blue-100 text-blue-800',
  danger: 'bg-red-100 text-red-800',
  muted: 'bg-muted text-foreground/70',
} as const;

const PAYMENT_STATUS: Record<string, StatusDisplay> = {
  confirmado: { label: 'Pago', className: TONES.success },
  pendente: { label: 'Ainda não confirmado', className: TONES.waiting },
  isento: { label: 'Isento', className: TONES.info },
  cancelado: { label: 'Cancelado', className: TONES.danger },
};

export const getPaymentStatusDisplay = (status: string | null | undefined): StatusDisplay =>
  PAYMENT_STATUS[status?.toLowerCase() || 'pendente'] ?? { label: status!, className: TONES.muted };

/** Pagou ou não precisa pagar */
export const isPaymentSettled = (status: string) => ['confirmado', 'isento'].includes(status);

/** O banco tem as duas formas: "confirmado" e "confirmada" */
export const normalizeStatus = (status: string) => status.toLowerCase().replace(/a$/, 'o');

const MODALITY_STATUS: Record<string, StatusDisplay> = {
  confirmado: { label: 'Confirmada', className: TONES.success },
  pendente: { label: 'Aguardando confirmação', className: TONES.waiting },
  rejeitado: { label: 'Não aprovada', className: TONES.danger },
  cancelado: { label: 'Cancelada', className: TONES.muted },
};

export const getModalityStatusDisplay = (status: string): StatusDisplay =>
  MODALITY_STATUS[normalizeStatus(status)] ?? { label: status, className: TONES.muted };

export const isConfirmedEnrollment = (status: string) => normalizeStatus(status) === 'confirmado';
export const isCancelledEnrollment = (status: string) => normalizeStatus(status) === 'cancelado';

/** Inscrição que vale: aguardando ou confirmada */
export const isActiveEnrollment = (status: string) => !['cancelado', 'rejeitado'].includes(normalizeStatus(status));
