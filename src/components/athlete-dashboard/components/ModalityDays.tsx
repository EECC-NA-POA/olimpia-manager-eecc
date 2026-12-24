import { useId, useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { type WhatsAppGroup, findGroupLinkForModality } from '@/hooks/useModalityGroups';
import type { Representative } from '@/lib/api/representatives';
import { getModalityStatusDisplay, isActiveEnrollment, isCancelledEnrollment, isConfirmedEnrollment, TONES } from '@/lib/athleteStatus';
import { getModalityTitle, isCancelledModality } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { type ModalityEnrollment, type ModalityScheduleItem, type ScheduleRow, groupByDay } from '../hooks/useModalitySchedules';
import { CARD } from './Section';
import { showHour } from '@/i18n/format';
import { t } from '@/i18n/t';

/** Com quem falar sobre cada modalidade, na sede da pessoa */
export interface ModalityContacts {
  groups: WhatsAppGroup[];
  representatives: Representative[];
}

/** Quem saiu e voltou pode ter duas inscrições na mesma modalidade: vale a ativa */
export function splitEnrollments<T extends ModalityEnrollment>(enrollments: T[]) {
  const active = enrollments.filter(({ status }) => isActiveEnrollment(status));
  const inactive = enrollments.filter(({ modalidade }) => !active.some(other => other.modalidade.id === modalidade.id));
  return {
    active,
    rejected: inactive.filter(({ status }) => !isCancelledEnrollment(status)),
    cancelled: inactive.filter(({ status }) => isCancelledEnrollment(status)),
  };
}

const CANCELLED = { label: t('A modalidade foi cancelada'), className: TONES.danger };

const StatusBadge = ({ status, isCancelled }: { status: string; isCancelled?: boolean }) => {
  const { label, className } = isCancelled ? CANCELLED : getModalityStatusDisplay(status);
  return <Badge variant="outline" className={cn('mt-1.5 border-transparent', className)}>{label}</Badge>;
};

interface ModalityDaysProps<T extends ModalityEnrollment> {
  enrollments: T[];
  /** Vazio quando não deu para carregar: as linhas aparecem sem dia e sem hora */
  schedules: ModalityScheduleItem[] | undefined;
  contacts: ModalityContacts;
  /** Abaixo do nome da criança, o título do dia desce um nível */
  heading?: 'h3' | 'h4';
  onWithdraw?: (enrollment: T) => void;
}

/** As modalidades de uma pessoa, separadas por dia, com a hora em destaque */
export function ModalityDays<T extends ModalityEnrollment>({ enrollments, schedules, contacts, heading: Heading = 'h3', onWithdraw }: ModalityDaysProps<T>) {
  if (!schedules) {
    return (
      <ul className={cn('divide-y divide-border', CARD)}>
        {enrollments.map(enrollment => (
          <ModalityRow key={enrollment.id} row={{ enrollment, place: '' }} contacts={contacts} onWithdraw={onWithdraw} />
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-4">
      {groupByDay(enrollments, schedules).map(({ title, isToday, isPast, rows }) => (
        <div key={title}>
          <Heading className="mb-2 text-base font-semibold">
            {isToday && <span className="mr-2 rounded bg-olimpics-orange-primary px-2 py-0.5">{t('Hoje')}</span>}
            {title}
            {isPast && <span className="font-normal text-muted-foreground"> {t('(já aconteceu)')}</span>}
          </Heading>
          <ul className={cn('divide-y divide-border', CARD)}>
            {rows.map(row => (
              <ModalityRow
                // Pela posição, a linha aberta de quem saiu passaria para a modalidade seguinte
                key={[row.enrollment.id, row.schedule?.horario_inicio, row.schedule?.horario_fim, row.place].join('|')}
                row={row}
                isPast={isPast}
                contacts={contacts}
                onWithdraw={isPast ? undefined : onWithdraw}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export const SchedulesError = ({ onRetry }: { onRetry: () => void }) => (
  <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
    <p className="text-base font-medium">{t('Não foi possível carregar os dias e os horários.')}</p>
    <Button variant="outline" className="mt-3 h-12 w-full text-base text-foreground" onClick={onRetry}>{t('Tentar de novo')}</Button>
  </div>
);

export const RejectedModalities = ({ enrollments, heading: Heading = 'h3' }: { enrollments: ModalityEnrollment[]; heading?: 'h3' | 'h4' }) => (
  <div>
    <Heading className="mb-2 text-base font-semibold">{t('Não aprovadas')}</Heading>
    <ul className={cn('divide-y divide-border', CARD)}>
      {enrollments.map(({ id, status, modalidade }) => (
        <li key={id} className="p-3">
          <span className="block break-words text-base font-semibold leading-snug">{getModalityTitle(modalidade)}</span>
          <StatusBadge status={status} />
        </li>
      ))}
    </ul>
    <p className="mt-2 text-sm text-muted-foreground">{t('Quer saber o motivo? Fale com a organização.')}</p>
  </div>
);

interface ModalityRowProps<T extends ModalityEnrollment> extends Pick<ModalityDaysProps<T>, 'contacts' | 'onWithdraw'> {
  row: ScheduleRow<T>;
  isPast?: boolean;
}

const CONTACT_BUTTON = 'h-auto min-h-12 w-full whitespace-normal text-base text-green-800';

function ModalityRow<T extends ModalityEnrollment>({ row: { enrollment, schedule, place }, isPast, contacts, onWithdraw }: ModalityRowProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();

  const { modalidade, status } = enrollment;
  const group = isConfirmedEnrollment(status) && findGroupLinkForModality(contacts.groups, modalidade.id);
  const representatives = contacts.representatives.filter(({ modalityId, name }) => modalityId === modalidade.id && name);
  const hasDetails = !!group || representatives.length > 0 || !!onWithdraw;

  const summary = (
    <>
      {schedule && (
        <span className="w-16 shrink-0 self-start">
          {schedule.horario_inicio
            ? <span className="block font-display text-[1.75rem] font-bold leading-none text-olimpics-green-deep">{showHour(schedule.horario_inicio)}</span>
            : <span className="block text-sm leading-tight text-muted-foreground">{t('Horário a definir')}</span>}
          {schedule.horario_inicio && schedule.horario_fim && (
            <span className="mt-1 block text-sm leading-tight text-muted-foreground">{t`às ${showHour(schedule.horario_fim)}`}</span>
          )}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-semibold leading-snug">{getModalityTitle(modalidade)}</span>
        {place && <span className="block break-words text-base leading-snug text-muted-foreground">{place}</span>}
        {!isPast && <StatusBadge status={status} isCancelled={isCancelledModality(modalidade)} />}
      </span>
      {hasDetails && <ChevronDown aria-hidden className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />}
    </>
  );
  const rowClass = 'flex w-full items-center gap-3 px-3 py-3 text-left';

  return (
    <li data-modality={modalidade.id}>
      {hasDetails ? (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailsId}
          onClick={() => setIsOpen(!isOpen)}
          className={cn(rowClass, 'hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring')}
        >
          {summary}
        </button>
      ) : <div className={rowClass}>{summary}</div>}

      {isOpen && hasDetails && (
        <div id={detailsId} className="space-y-2 px-3 pb-4">
          {group && (
            <Button asChild variant="outline" className={CONTACT_BUTTON}>
              <a href={group.link} target="_blank" rel="noopener noreferrer"><MessageCircle />{t('Entrar no grupo do WhatsApp')}</a>
            </Button>
          )}
          {representatives.map(({ id, name, phone }) => (
            <div key={id} className="space-y-1">
              {phone && (
                <Button asChild variant="outline" className={CONTACT_BUTTON}>
                  <a href={getWhatsAppUrl(phone)} target="_blank" rel="noopener noreferrer"><MessageCircle />{t`Falar com ${name}`}</a>
                </Button>
              )}
              <p className="text-sm text-muted-foreground">{t`${name} representa esta modalidade na sua sede.`}</p>
            </div>
          ))}
          {onWithdraw && (
            <Button variant="link" className="px-0 text-base text-destructive underline" onClick={() => onWithdraw(enrollment)}>
              {t('Desistir desta modalidade')}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
