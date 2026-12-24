import { t } from '@/i18n/t';

/** Situação do pagamento e da inscrição em modalidade, nas palavras que o atleta lê. */
interface StatusDisplay {
  label: string;
  className: string;
}

export const TONES = {
  success: 'bg-green-100 text-green-800',
  waiting: 'bg-yellow-100 text-yellow-800',
  info: 'bg-blue-100 text-blue-800',
  danger: 'bg-red-100 text-red-800',
  muted: 'bg-muted text-foreground/70',
} as const;

interface PaymentDisplay extends StatusDisplay {
  /** Onde o título já diz "Pagamento": coluna e filtro */
  short: string;
  /** Solta ao lado do nome da pessoa */
  tag: string;
}

const PAYMENT_STATUS: Record<string, PaymentDisplay> = {
  confirmado: { label: t('Pago'), short: t('Pago'), tag: t('Pago'), className: TONES.success },
  pendente: { label: t('Ainda não confirmado'), short: t('A confirmar'), tag: t('Pagamento a confirmar'), className: TONES.waiting },
  isento: { label: t('Isento'), short: t('Isento'), tag: t('Isento'), className: TONES.info },
  cancelado: { label: t('Cancelado'), short: t('Cancelado'), tag: t('Pagamento cancelado'), className: TONES.danger },
};

export const getPaymentStatusDisplay = (status: string | null | undefined): PaymentDisplay =>
  PAYMENT_STATUS[status?.toLowerCase() || 'pendente'] ?? { label: status!, short: status!, tag: status!, className: TONES.muted };

/** Pagou ou não precisa pagar */
export const isPaymentSettled = (status: string) => ['confirmado', 'isento'].includes(status);

/** O banco tem as duas formas: "confirmado" e "confirmada" */
export const normalizeStatus = (status: string) => status.toLowerCase().replace(/a$/, 'o');

const MODALITY_STATUS: Record<string, StatusDisplay> = {
  confirmado: { label: t('Confirmada'), className: TONES.success },
  pendente: { label: t('Aguardando confirmação'), className: TONES.waiting },
  rejeitado: { label: t('Não aprovada'), className: TONES.danger },
  cancelado: { label: t('Cancelada'), className: TONES.muted },
};

export const getModalityStatusDisplay = (status: string): StatusDisplay =>
  MODALITY_STATUS[normalizeStatus(status)] ?? { label: status, className: TONES.muted };

export const isConfirmedEnrollment = (status: string) => normalizeStatus(status) === 'confirmado';
export const isPendingEnrollment = (status: string) => normalizeStatus(status) === 'pendente';
export const isCancelledEnrollment = (status: string) => normalizeStatus(status) === 'cancelado';

/** Inscrição que vale: aguardando ou confirmada */
export const isActiveEnrollment = (status: string) => !['cancelado', 'rejeitado'].includes(normalizeStatus(status));
