import { endOfDateOnly } from '@/lib/dates';
import { countByWeek } from '@/lib/eventStats';
import { countText } from '@/lib/text';
import type { Event } from '@/lib/types/database';
import type { AthleteManagement } from '@/types/api';
import { Columns } from '../charts/Columns';
import { HeroCard } from '../charts/StatCard';
import { getDeadlineText, isCollecting } from './deadline';
import { showNumber } from '@/i18n/format';
import { bit, rich, t } from '@/i18n/t';

interface PeopleHeroProps {
  people: AthleteManagement[];
  event: Event;
  /** "pessoas no evento" */
  label: string;
}

export function PeopleHero({ people, event, label }: PeopleHeroProps) {
  const now = new Date();
  const deadline = endOfDateOnly(event.data_fim_inscricao);
  const isOpen = isCollecting(event);
  // Fechadas as inscrições, a última semana é a do prazo: depois dela ninguém mais entra
  const end = isOpen || !deadline || deadline > now ? now : deadline;
  const allWeeks = countByWeek(people.flatMap(({ registeredAt }) => registeredAt ?? []), end);
  // Número de três algarismos pede coluna mais larga para não encostar no vizinho em 320 px
  const weeks = allWeeks.some(({ count }) => count > 99) ? allWeeks.slice(-8) : allWeeks;
  const [previous, current] = weeks.slice(-2).map(({ count }) => count);

  return (
    <HeroCard value={showNumber(people.length)} label={label} note={getDeadlineText(event)}>
      {isOpen ? <LastWeek current={current ?? 0} previous={previous ?? 0} /> : weeks.length > 0 && <p className="font-semibold">{t('Quando as inscrições chegaram')}</p>}
      {weeks.length > 0 && (
        <Columns
          points={weeks.map(({ since, until, count }) => ({ label: t`${since} a ${until}`, value: count }))}
          label={t('Pessoas que entraram por semana')}
          ends={[t`desde ${weeks[0].since}, por semana`, isOpen ? t('últimos 7 dias') : t('última semana')]}
          highlightLast={isOpen}
        />
      )}
    </HeroCard>
  );
}

function LastWeek({ current, previous }: { current: number; previous: number }) {
  if (current === 0) {
    return (
      <p>
        {rich`${<strong className="font-semibold">{bit`Ninguém entrou nos últimos 7 dias.`}</strong>}${previous > 0 && bit` Na semana antes ${previous === 1 ? bit`foi 1` : bit`foram ${previous}`}.`}`}
      </p>
    );
  }
  const difference = current - previous;
  return (
    <p>
      {rich`${<strong className="font-semibold">{bit`${countText(current, t('entrou'), t('entraram'))} nos últimos 7 dias`}</strong>}${previous === 0 ? bit`. Na semana antes, ninguém.` : difference === 0 ? bit`, o mesmo que na semana antes.` : bit`, ${Math.abs(difference)} a ${difference > 0 ? bit`mais` : bit`menos`} que na semana antes.`}`}
    </p>
  );
}
