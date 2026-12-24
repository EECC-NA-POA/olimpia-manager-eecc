import { differenceInYears } from 'date-fns';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { parseDateOnly } from '@/lib/dates';
import { getEnrollmentClosedMessage } from '@/lib/eventEnrollment';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';
import type { DependentEnrollments, useDependentEnrollments } from '../hooks/useDependentEnrollments';
import type { ModalityScheduleItem } from '../hooks/useModalitySchedules';
import { type ModalityContacts, ModalityDays, RejectedModalities, splitEnrollments } from './ModalityDays';
import { CARD, Section } from './Section';
import { bit, rich, t } from '@/i18n/t';

const REGISTER_PATH = '/cadastrar-dependente';

const describeAge = (birthDate: string) => {
  const date = parseDateOnly(birthDate);
  if (!date) return '';
  const age = differenceInYears(new Date(), date);
  return t`${age} ${age === 1 ? bit`ano` : bit`anos`}`;
};

interface ChildrenSectionProps {
  event: Event;
  query: ReturnType<typeof useDependentEnrollments>;
  schedules: ModalityScheduleItem[] | undefined;
  contacts: ModalityContacts;
  /** Responsável que não compete: para ele, a criança é o assunto da tela */
  isAudience?: boolean;
  isReadOnly?: boolean;
}

/** As crianças que a pessoa inscreveu, com dia, hora e lugar de cada modalidade */
export function ChildrenSection({ event, query, schedules, contacts, isAudience, isReadOnly }: ChildrenSectionProps) {
  const closedMessage = getEnrollmentClosedMessage(event);
  const canRegister = !isReadOnly && !closedMessage;

  if (query.isLoading) return null;
  if (!query.data) return <ErrorState compact onRetry={() => query.refetch()} message={t('Não foi possível carregar as crianças')} />;
  const dependents = query.data;

  if (dependents.length === 0) {
    if (!isAudience) {
      return canRegister && (
        <Button asChild variant="link" className="w-full whitespace-normal text-base underline lg:w-fit lg:px-0">
          <Link to={REGISTER_PATH}>{t('Inscrever uma criança de até 12 anos')}</Link>
        </Button>
      );
    }
    if (canRegister) return <RegisterInvitation />;
    return !isReadOnly && <p className="rounded-lg bg-muted p-3 text-base">{closedMessage}</p>;
  }

  const isFeeUnknown = dependents.some(({ amountDue }) => amountDue === null);
  const amountDue = dependents.reduce((total, dependent) => total + (dependent.amountDue ?? 0), 0);
  return (
    <Section title={t('Crianças')}>
      <div className="space-y-8">
        {dependents.map(dependent => (
          <Child key={dependent.id} dependent={dependent} schedules={schedules} contacts={contacts} />
        ))}
      </div>
      {isFeeUnknown && !isReadOnly && <p className="text-base">{t('A taxa das crianças não carregou. Para saber o valor, fale com a organização.')}</p>}
      {!isFeeUnknown && amountDue > 0 && !isReadOnly && (
        <p className="text-base">{rich`Taxa das crianças: ${<strong className="font-semibold">{formatToCurrency(amountDue)}</strong>}. Para pagar, fale com a organização.`}</p>
      )}
      {canRegister && (
        <Button asChild variant="outline" className="h-12 w-full text-base">
          <Link to={REGISTER_PATH}>{t('Inscrever outra criança')}</Link>
        </Button>
      )}
    </Section>
  );
}

interface ChildProps {
  dependent: DependentEnrollments;
  schedules: ModalityScheduleItem[] | undefined;
  contacts: ModalityContacts;
}

const Child = ({ dependent: { name, birthDate, enrollments }, schedules, contacts }: ChildProps) => {
  const { active, rejected } = splitEnrollments(enrollments);
  return (
    <div className="space-y-3">
      <h3 className="break-words text-lg font-semibold leading-snug">
        {name} <span className="text-base font-normal text-muted-foreground">{describeAge(birthDate)}</span>
      </h3>
      {active.length > 0 && <ModalityDays enrollments={active} schedules={schedules} contacts={contacts} heading="h4" />}
      {rejected.length > 0 && <RejectedModalities enrollments={rejected} heading="h4" />}
      {active.length === 0 && rejected.length === 0 && <p className="text-base">{t('Nenhuma modalidade ativa. Fale com a organização.')}</p>}
    </div>
  );
};

const RegisterInvitation = () => (
  <section className={cn(CARD, 'p-4')}>
    <h2 className="text-lg font-semibold leading-snug">{t('Vai inscrever uma criança de até 12 anos?')}</h2>
    <p className="mt-1 text-base">{t('Você responde 4 perguntas curtas e escolhe as modalidades dela.')}</p>
    <Button asChild className="mt-4 h-12 w-full text-base"><Link to={REGISTER_PATH}>{t('Inscrever uma criança')}</Link></Button>
    <p className="mt-3 text-sm text-muted-foreground">{t('Só vai assistir? Não precisa fazer mais nada.')}</p>
  </section>
);
