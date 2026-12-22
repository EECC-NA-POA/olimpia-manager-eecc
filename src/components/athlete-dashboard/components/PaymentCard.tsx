import { ReactNode } from 'react';
import { CreditCard, ExternalLink, MessageCircle } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { endOfDateOnly, formatDateOnly } from '@/lib/dates';
import { getPixCodeAmount } from '@/lib/pix';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { formatToCurrency } from '@/utils/formatters';
import { AthletePaymentStatus } from '../hooks/useAthletePaymentStatus';

const Step = ({ number, title, children }: { number: number; title: string; children: ReactNode }) => (
  <li className="flex gap-3">
    <span
      aria-hidden
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-olimpics-green-primary text-sm font-bold text-white"
    >
      {number}
    </span>
    <div className="min-w-0 flex-1 space-y-3">
      <h3 className="pt-0.5 font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  </li>
);

interface PaymentCardProps {
  payment: AthletePaymentStatus;
  amount: number;
}

/** O que falta para o pagamento ser confirmado, em passos. Só para quem tem taxa a pagar. */
export function PaymentCard({ payment, amount }: PaymentCardProps) {
  const contactName = payment.contato_nome || 'a organização';
  const contactUrl = payment.contato_telefone &&
    getWhatsAppUrl(payment.contato_telefone, 'Olá! Preciso de ajuda com o pagamento da taxa de inscrição.');

  const contactButton = contactUrl && (
    <Button asChild variant="outline" className="h-auto w-full whitespace-normal text-green-800">
      <a href={contactUrl} target="_blank" rel="noopener noreferrer">
        <MessageCircle />
        Falar com {contactName} no WhatsApp
      </a>
    </Button>
  );

  const deadline = endOfDateOnly(payment.data_limite);
  const isLate = !!deadline && deadline < new Date();

  // Se a organização ajustou o valor da pessoa, o código e o QR da taxa cobram o valor antigo
  const codeAmount = payment.qr_code_codigo ? getPixCodeAmount(payment.qr_code_codigo) : null;
  const isCodeUsable = codeAmount === null || Math.abs(codeAmount - amount) < 0.005;
  const pixCode = isCodeUsable ? payment.qr_code_codigo : null;
  // Só com a imagem não dá para saber que valor ela cobra: com valor ajustado, a chave é mais segura
  const isImageDoubtful = !payment.qr_code_codigo && !!payment.pix_key && payment.valor_taxa !== amount;
  const qrCodeImage = isCodeUsable && !isImageDoubtful ? payment.qr_code_image : null;
  const hasPix = !!(pixCode || payment.pix_key || qrCodeImage);

  if (payment.status_pagamento === 'cancelado') {
    return (
      <PaymentFrame title="Pagamento cancelado" amount={amount}>
        <p>Fale com {contactName} para saber o motivo e o que fazer.</p>
        {contactButton}
      </PaymentFrame>
    );
  }

  if (payment.comprovante_url) {
    return (
      <PaymentFrame title="Comprovante recebido" amount={amount}>
        <p>Agora é só aguardar: a organização vai conferir e confirmar o seu pagamento aqui.</p>
        {contactButton}
      </PaymentFrame>
    );
  }

  return (
    <PaymentFrame title="Pagamento ainda não confirmado" amount={amount}>
      <p>
        <strong>Já pagou e enviou o comprovante?</strong> É só aguardar a organização confirmar.
        <br />
        <strong>Ainda não pagou?</strong> Siga os passos.
      </p>
      {deadline && (
        <p className={isLate ? 'font-semibold text-red-700' : undefined}>
          {isLate
            ? `O prazo para pagar era ${formatDateOnly(payment.data_limite)}. Antes de pagar, fale com ${contactName}.`
            : <>Pague até <strong>{formatDateOnly(payment.data_limite)}</strong>.</>}
        </p>
      )}

      <ol className="space-y-6 pt-2">
        <Step number={1} title={`Pague ${formatToCurrency(amount)} por PIX`}>
          {pixCode && (
            <>
              <CopyButton text={pixCode} size="lg" className="w-full text-base">Copiar código PIX</CopyButton>
              <p className="text-sm text-muted-foreground">
                Abra o aplicativo do seu banco, escolha "PIX Copia e Cola" e cole o código.
              </p>
            </>
          )}
          {payment.pix_key && (
            <div className="space-y-2 rounded-lg border bg-background p-3">
              <p className="text-sm text-muted-foreground">
                {pixCode ? 'Se preferir, use a chave PIX:' : 'Chave PIX:'}
              </p>
              <p className="select-all break-all font-medium text-foreground">{payment.pix_key}</p>
              <CopyButton text={payment.pix_key} variant={pixCode ? 'outline' : 'default'} className="w-full">
                Copiar chave PIX
              </CopyButton>
            </div>
          )}
          {qrCodeImage && (
            <figure className="rounded-lg border bg-background p-3 text-center">
              <img src={qrCodeImage} alt="QR Code do PIX" className="mx-auto w-full max-w-[200px]" />
              <figcaption className="mt-2 text-sm text-muted-foreground">
                Ou leia o QR Code com o aplicativo do banco em outro celular.
              </figcaption>
            </figure>
          )}
          {!hasPix && (
            <p className="text-sm text-muted-foreground">
              Os dados do PIX ainda não estão aqui. Peça para {contactName}.
            </p>
          )}
        </Step>

        <Step number={2} title="Envie o comprovante">
          {payment.link_formulario ? (
            <Button
              asChild
              size="lg"
              className="w-full bg-olimpics-orange-primary text-base text-foreground hover:bg-olimpics-orange-secondary"
            >
              <a href={payment.link_formulario} target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                Enviar comprovante
              </a>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Mande o comprovante para {contactName}.</p>
          )}
        </Step>

        <Step number={3} title="Aguarde a confirmação">
          <p className="text-sm text-muted-foreground">
            A organização confere o pagamento e a situação muda para "Pago" nesta tela.
          </p>
        </Step>
      </ol>

      {contactButton}
    </PaymentFrame>
  );
}

const PaymentFrame = ({ title, amount, children }: { title: string; amount: number; children: ReactNode }) => (
  <Card className="border-yellow-500/50 bg-yellow-50/50 shadow-sm">
    <CardHeader className="px-4 pb-3 sm:px-6">
      <CardTitle className="flex items-start gap-2 text-lg font-semibold">
        <CreditCard className="mt-1 h-5 w-5 shrink-0 text-amber-700" />
        {title}
      </CardTitle>
      <p className="text-2xl font-bold text-foreground">{formatToCurrency(amount)}</p>
    </CardHeader>
    <CardContent className="max-w-xl space-y-4 px-4 text-base text-foreground sm:px-6 md:text-sm">{children}</CardContent>
  </Card>
);
