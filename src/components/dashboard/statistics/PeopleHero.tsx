import { endOfDateOnly } from '@/lib/dates';
import { countByWeek } from '@/lib/eventStats';
import { countText } from '@/lib/text';
import type { Event } from '@/lib/types/database';
import type { AthleteManagement } from '@/types/api';
import { Columns } from '../charts/Columns';
import { HeroCard } from '../charts/StatCard';
import { getDeadlineText, isCollecting } from './deadline';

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
    <HeroCard value={people.length.toLocaleString('pt-BR')} label={label} note={getDeadlineText(event)}>
      {isOpen ? <LastWeek current={current ?? 0} previous={previous ?? 0} /> : weeks.length > 0 && <p className="font-semibold">Quando as inscrições chegaram</p>}
      {weeks.length > 0 && (
        <Columns
          points={weeks.map(({ since, until, count }) => ({ label: `${since} a ${until}`, value: count }))}
          label="Pessoas que entraram por semana"
          ends={[`desde ${weeks[0].since}, por semana`, isOpen ? 'últimos 7 dias' : 'última semana']}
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
        <strong className="font-semibold">Ninguém entrou nos últimos 7 dias.</strong>
        {previous > 0 && ` Na semana antes ${previous === 1 ? 'foi 1' : `foram ${previous}`}.`}
      </p>
    );
  }
  const difference = current - previous;
  return (
    <p>
      <strong className="font-semibold">{countText(current, 'entrou', 'entraram')} nos últimos 7 dias</strong>
      {previous === 0 ? '. Na semana antes, ninguém.'
        : difference === 0 ? ', o mesmo que na semana antes.'
        : `, ${Math.abs(difference)} a ${difference > 0 ? 'mais' : 'menos'} que na semana antes.`}
    </p>
  );
}
