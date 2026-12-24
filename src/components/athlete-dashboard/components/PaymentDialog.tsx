import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, FULL_SCREEN_ON_PHONE } from '@/components/ui/dialog';
import { EmailText } from '@/components/ui/email-text';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatDateOnly } from '@/lib/dates';
import { getPixCodeAmount } from '@/lib/pix';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';
import type { AthletePaymentStatus } from '../hooks/useAthletePaymentStatus';
import { DIALOG_TITLE, Fold } from './Section';
import { bit, t } from '@/i18n/t';

interface PixOptions {
  code: string | null;
  key: string | null;
  qrCode: string | null;
}

/** Por onde dá para pagar o valor certo. Nulo quando a organização ainda não pôs os dados do PIX. */
export function getPixOptions({ qr_code_codigo, qr_code_image, pix_key, valor_taxa }: AthletePaymentStatus, amount: number): PixOptions | null {
  // Se a organização ajustou o valor da pessoa, o código e o QR da taxa cobram o valor antigo
  const codeAmount = qr_code_codigo ? getPixCodeAmount(qr_code_codigo) : null;
  const isCodeUsable = codeAmount === null || Math.abs(codeAmount - amount) < 0.005;
  // Só com a imagem não dá para saber que valor ela cobra: com valor ajustado, a chave é mais segura
  const isImageDoubtful = !qr_code_codigo && !!pix_key && valor_taxa !== amount;

  const code = isCodeUsable ? qr_code_codigo : null;
  const qrCode = isCodeUsable && !isImageDoubtful ? qr_code_image : null;
  return code || pix_key || qrCode ? { code, key: pix_key, qrCode } : null;
}

const Step = ({ title, children }: { title: string; children: ReactNode }) => (
  <li className="space-y-3">
    <h3 className="text-lg font-semibold leading-snug">{title}</h3>
    {children}
  </li>
);

interface PaymentDialogProps {
  payment: AthletePaymentStatus;
  amount: number;
  pix: PixOptions;
  contactName: string;
  contactButton: ReactNode;
  onClose: () => void;
}

/** Pagar em três passos. No computador o QR Code já aparece: ali o celular lê a tela. */
export function PaymentDialog({ payment, amount, pix, contactName, contactButton, onClose }: PaymentDialogProps) {
  const isMobile = useIsMobile();

  const otherWays = (pix.key || pix.qrCode) && (
    <div className="flex flex-col gap-5 md:flex-row md:items-center">
      {pix.qrCode && <img src={pix.qrCode} alt={t('QR Code do PIX')} className="mx-auto w-48 shrink-0 rounded-md border bg-white p-2 md:mx-0 md:w-40" />}
      <div className="min-w-0 flex-1 space-y-2 text-base">
        {pix.qrCode && <p>{isMobile ? t('O QR Code é para ler com outro celular.') : t('Aponte a câmera do aplicativo do banco para o QR Code.')}</p>}
        {pix.key && (
          <>
            <p>{t('Chave PIX:')} <strong className="select-all font-semibold"><EmailText text={pix.key} /></strong></p>
            <CopyButton text={pix.key} variant={pix.code ? 'outline' : 'default'} className="h-12 w-full text-base">{t('Copiar a chave PIX')}</CopyButton>
            <p>{t`Com a chave, digite o valor: ${formatToCurrency(amount)}.`}</p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <Dialog open inHistory onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className={cn('max-w-xl content-start gap-6 md:gap-4', FULL_SCREEN_ON_PHONE)}>
        <DialogHeader className="pr-8 text-left max-sm:pl-0">
          <DialogTitle className={DIALOG_TITLE}>{t`Pagar ${formatToCurrency(amount)} com PIX`}</DialogTitle>
          <DialogDescription className={cn('text-base text-foreground', !payment.data_limite && 'sr-only')}>
            {payment.data_limite ? t`Até ${formatDateOnly(payment.data_limite, "d 'de' MMMM 'de' yyyy")}` : t('Passos para pagar a inscrição')}
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-7 md:space-y-5">
          <Step title={pix.code ? t('1. Copie o código e pague no aplicativo do banco') : t('1. Pague no aplicativo do banco')}>
            {pix.code && (
              <>
                <CopyButton text={pix.code} className="h-14 w-full text-lg">{t('Copiar o código PIX')}</CopyButton>
                <p className="text-base">{t('No aplicativo do banco, escolha "PIX Copia e Cola" e cole o código.')}</p>
              </>
            )}
            {pix.code && isMobile && otherWays
              ? <Fold title={t`Outra forma: ${pix.key && pix.qrCode ? bit`chave PIX ou QR Code` : pix.key ? bit`chave PIX` : bit`QR Code`}`}>{otherWays}</Fold>
              : otherWays}
          </Step>
          <Step title={t('2. Mande o comprovante')}>
            {payment.link_formulario ? (
              <Button asChild className="h-14 w-full bg-olimpics-orange-primary text-lg text-foreground hover:bg-olimpics-orange-secondary">
                <a href={payment.link_formulario} target="_blank" rel="noopener noreferrer"><ExternalLink />{t('Enviar comprovante')}</a>
              </Button>
            ) : <p className="text-base">{t`Mande o comprovante para ${contactName}.`}</p>}
          </Step>
          <Step title={t('3. Aguarde')}>
            <p className="text-base">{t('A organização confere, e aqui passa a aparecer "Pago".')}</p>
          </Step>
        </ol>
        {contactButton}
      </DialogContent>
    </Dialog>
  );
}
