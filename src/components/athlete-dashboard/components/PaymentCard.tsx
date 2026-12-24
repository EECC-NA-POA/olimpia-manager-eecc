import type { ReactNode } from 'react';
import { isPast, isToday } from 'date-fns';
import { MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { endOfDateOnly, formatDateOnly } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { formatToCurrency } from '@/utils/formatters';
import type { AthletePaymentStatus } from '../hooks/useAthletePaymentStatus';
import { PaymentDialog, getPixOptions } from './PaymentDialog';
import { PENDING_CARD } from './Section';
import { t, tAs } from '@/i18n/t';

const LONG_DATE = "d 'de' MMMM";

/** Uma linha quando está tudo certo. Quando falta pagar, o valor, o prazo e um botão. */
export function PaymentCard({ payment }: { payment: AthletePaymentStatus }) {
  const panel = useUrlPanel('pagar');
  const amount = payment.valor ?? 0;

  if (payment.isento || payment.status_pagamento === 'confirmado' || !amount) {
    return <PaymentLine payment={payment} />;
  }

  const contactName = payment.contato_nome || t('a organização');
  const contactButton = payment.contato_telefone && (
    <Button asChild variant="outline" className="h-auto min-h-12 w-full whitespace-normal text-base text-green-800">
      <a
        href={getWhatsAppUrl(payment.contato_telefone, t('Olá! Preciso de ajuda com o pagamento da taxa de inscrição.'))}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle />
        {t`Falar com ${contactName}`}
      </a>
    </Button>
  );

  if (payment.status_pagamento === 'cancelado') {
    return <PendingPayment title={t('Pagamento cancelado')} amount={amount} action={contactButton} text={t`Fale com ${contactName} para saber o motivo.`} />;
  }
  if (payment.comprovante_url) {
    return <PendingPayment title={t('Comprovante recebido')} amount={amount} text={t('Agora é só aguardar: a organização confere e confirma aqui.')} />;
  }

  const deadline = endOfDateOnly(payment.data_limite);
  if (deadline && isPast(deadline)) {
    return (
      <PendingPayment
        title={t('Falta pagar')}
        amount={amount}
        deadline={<span className="font-semibold text-red-700">{t`o prazo era ${formatDateOnly(payment.data_limite, LONG_DATE)}`}</span>}
        action={contactButton}
        text={t`Já pagou e mandou o comprovante? É só aguardar. Se ainda não pagou, fale antes com ${contactName}.`}
      />
    );
  }

  const deadlineText = deadline && (isToday(deadline) ? <strong className="font-semibold">{t('até hoje')}</strong> : tAs('prazo')`até ${formatDateOnly(payment.data_limite, LONG_DATE)}`);
  const pix = getPixOptions(payment, amount);
  if (!pix) {
    return (
      <PendingPayment
        title={t('Falta pagar')}
        amount={amount}
        deadline={deadlineText}
        action={contactButton}
        text={t`Os dados do PIX ainda não estão aqui. Peça para ${contactName}.`}
      />
    );
  }

  return (
    <>
      <PendingPayment
        title={t('Falta pagar')}
        amount={amount}
        deadline={deadlineText}
        action={<Button className="h-12 w-full text-base" onClick={() => panel.open('1')}>{t('Pagar com PIX')}</Button>}
        text={t('Já pagou e mandou o comprovante? É só aguardar: a organização confirma aqui.')}
      />
      {panel.value && (
        <PaymentDialog payment={payment} amount={amount} pix={pix} contactName={contactName} contactButton={contactButton} onClose={panel.close} />
      )}
    </>
  );
}

const FREE = { ...getPaymentStatusDisplay('confirmado'), label: t('Gratuito') };
const NO_AMOUNT = { label: t('A definir'), className: 'bg-muted text-foreground' };

const PaymentLine = ({ payment: { isento, status_pagamento, valor } }: { payment: AthletePaymentStatus }) => {
  const isSettled = isento || status_pagamento === 'confirmado';
  const { label, className } = isSettled ? getPaymentStatusDisplay(isento ? 'isento' : status_pagamento) : valor === 0 ? FREE : NO_AMOUNT;
  return (
    <p className="flex min-h-11 items-center justify-between gap-3 text-base">
      {t('Pagamento da inscrição')}
      <Badge variant="outline" className={cn('shrink-0 border-transparent text-sm', className)}>{label}</Badge>
    </p>
  );
};

interface PendingPaymentProps {
  title: string;
  amount: number;
  deadline?: ReactNode;
  action?: ReactNode;
  text: string;
}

const PendingPayment = ({ title, amount, deadline, action, text }: PendingPaymentProps) => (
  <section className={PENDING_CARD}>
    <h2 className="text-base font-semibold">{title}</h2>
    <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <span className="font-display text-4xl font-bold leading-none">{formatToCurrency(amount)}</span>
      {deadline && <span className="text-base">{deadline}</span>}
    </p>
    {action && <div className="mt-4">{action}</div>}
    <p className="mt-3 text-sm text-muted-foreground">{text}</p>
  </section>
);
