import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { t } from '@/i18n/t';

interface WhatsAppLinkProps {
  phone: string;
  name: string;
  className?: string;
}

/** Só o desenho, para a linha de uma pessoa. O toque não abre a pessoa. */
export const WhatsAppLink = ({ phone, name, className }: WhatsAppLinkProps) => (
  <Button asChild variant="ghost" size="icon" className={cn('shrink-0 text-primary', className)}>
    <a
      href={getWhatsAppUrl(phone)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t`WhatsApp de ${name}`}
      onClick={event => event.stopPropagation()}
    >
      <MessageCircle className="!size-5" />
    </a>
  </Button>
);
