import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AthleteManagement } from '@/lib/api';
import { formatPhone, toBrazilianPhoneDigits } from '@/lib/masks';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { isDependent } from './athleteText';
import { usePerson } from './hooks/usePerson';
import { t } from '@/i18n/t';

const WhatsAppButton = ({ label, phone }: { label: string; phone: string }) => (
  <Button asChild variant="outline" className="h-auto w-full whitespace-normal sm:w-auto">
    <a href={getWhatsAppUrl(phone)} target="_blank" rel="noopener noreferrer">
      <MessageCircle className="text-primary" />
      <span>{label} <span className="whitespace-nowrap">{formatPhone(phone)}</span></span>
    </a>
  </Button>
);

/** A criança é cadastrada com o telefone do responsável: ele só aparece à parte quando mudou */
export function AthleteContact({ athlete }: { athlete: AthleteManagement }) {
  const { data: guardian } = usePerson(isDependent(athlete) ? athlete.usuario_registrador_id : null);
  const hasOtherPhone = guardian?.telefone && toBrazilianPhoneDigits(guardian.telefone) !== toBrazilianPhoneDigits(athlete.telefone);

  return (
    <div className="space-y-2">
      {guardian && <p className="break-words text-sm">{t('Responsável:')} {guardian.nome_completo}</p>}
      <div className="flex flex-wrap gap-2">
        {athlete.telefone && <WhatsAppButton label={t('WhatsApp')} phone={athlete.telefone} />}
        {hasOtherPhone && <WhatsAppButton label={t('WhatsApp do responsável')} phone={guardian.telefone} />}
      </div>
    </div>
  );
}
