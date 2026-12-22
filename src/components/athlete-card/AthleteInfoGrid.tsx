import { Building2, CreditCard, Mail, MessageCircle, Phone, User, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AthleteManagement } from '@/lib/api';
import { formatDocument, formatPhone } from '@/lib/masks';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { isDependent } from './AthleteBadges';
import { usePerson } from './hooks/usePerson';

function InfoLine({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-foreground">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}

function PhoneLine({ phone, name }: { phone: string; name: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <InfoLine icon={Phone}><span className="whitespace-nowrap">{formatPhone(phone)}</span></InfoLine>
      <Button asChild variant="outline" size="sm" className="shrink-0 px-2">
        <a href={getWhatsAppUrl(phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${name}`}>
          <MessageCircle className="mr-1 h-4 w-4" />
          WhatsApp
        </a>
      </Button>
    </div>
  );
}

export function AthleteInfoGrid({ athlete }: { athlete: AthleteManagement }) {
  const { data: guardian } = usePerson(isDependent(athlete) ? athlete.usuario_registrador_id : null);

  return (
    <div className="space-y-2 rounded-lg bg-muted/50 p-3 sm:p-4">
      {athlete.telefone && <PhoneLine phone={athlete.telefone} name={athlete.nome_atleta} />}
      {athlete.email && <InfoLine icon={Mail}>{athlete.email}</InfoLine>}
      <InfoLine icon={Building2}>{athlete.filial_nome || 'Sede não informada'}</InfoLine>
      {athlete.numero_documento && (
        <InfoLine icon={CreditCard}>{formatDocument(athlete.tipo_documento, athlete.numero_documento)}</InfoLine>
      )}
      {athlete.genero && <InfoLine icon={User}>{athlete.genero}</InfoLine>}

      {guardian && (
        <div className="space-y-2 border-t pt-3">
          <h4 className="text-sm font-semibold">Responsável</h4>
          <InfoLine icon={User}>{guardian.nome_completo}</InfoLine>
          {guardian.telefone && <PhoneLine phone={guardian.telefone} name={guardian.nome_completo} />}
          {guardian.email && <InfoLine icon={Mail}>{guardian.email}</InfoLine>}
        </div>
      )}
    </div>
  );
}
