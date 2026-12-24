import { StatusBadge } from '@/components/dashboard/components/StatusBadge';
import { WhatsAppLink } from '@/components/dashboard/components/WhatsAppLink';
import type { AthleteManagement } from '@/lib/api';
import { getPaymentStatusDisplay, isActiveEnrollment, isPendingEnrollment, TONES } from '@/lib/athleteStatus';
import { getAthleteLine } from './athleteText';
import { t } from '@/i18n/t';

interface AthleteRowProps {
  athlete: AthleteManagement;
  isCurrentUser: boolean;
  showBranch: boolean;
  onOpen: () => void;
}

/** Uma pessoa na lista. O botão do nome cobre a linha inteira, e só o WhatsApp fica por cima dele. */
export function AthleteRow({ athlete, isCurrentUser, showBranch, onOpen }: AthleteRowProps) {
  const { nome_atleta: name, modalidades, telefone } = athlete;
  const payment = getPaymentStatusDisplay(athlete.status_pagamento);
  const pendingCount = modalidades.filter(({ status }) => isPendingEnrollment(status)).length;

  return (
    <li className="relative space-y-1.5 px-4 py-3 hover:bg-muted/40">
      <div className="pr-10">
        <button
          type="button"
          aria-label={t`Abrir ${name}`}
          onClick={onOpen}
          className="block max-w-full break-words text-left font-semibold leading-snug after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
        >
          {name}
        </button>
        <p className="text-sm text-muted-foreground">{getAthleteLine(athlete, isCurrentUser, showBranch)}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge label={payment.tag} className={payment.className} />
        {pendingCount > 0 && <StatusBadge label={t`${pendingCount} para aprovar`} className={TONES.waiting} />}
        {!modalidades.some(({ status }) => isActiveEnrollment(status)) && <StatusBadge label={t('Sem modalidade')} className={TONES.muted} />}
      </div>
      {telefone && <WhatsAppLink phone={telefone} name={name} className="absolute right-1.5 top-1.5 z-10 !mt-0" />}
    </li>
  );
}
