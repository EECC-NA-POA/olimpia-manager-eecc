import ErrorBoundary from '@/components/ErrorBoundary';
import { useMyPlaces } from '@/hooks/useMyPlaces';
import type { useDependentEnrollments } from '../hooks/useDependentEnrollments';
import type { ModalityScheduleItem } from '../hooks/useModalitySchedules';
import { PlaceCard, type PlaceCardProps } from './PlaceCard';
import { PLACE_CARDS } from './placeCards';
import { getNextActivity } from './placeText';
import { t } from '@/i18n/t';

interface MyPlacesProps {
  userId: string;
  eventId: string;
  /** As crianças e o cronograma, que a tela já leu. Chamar de novo aqui leria outra vez. */
  dependents: ReturnType<typeof useDependentEnrollments>;
  schedules: ModalityScheduleItem[];
}

/** Onde a pessoa e as crianças dela competem. Sem nada montado, ou sem conseguir ler, o bloco não aparece. */
export function MyPlaces({ userId, eventId, dependents, schedules }: MyPlacesProps) {
  const { places, seenAt } = useMyPlaces(userId, eventId, dependents);
  if (places.length === 0) return null;

  const cards = places
    .map(item => ({ item, activity: getNextActivity(schedules, item.modality.id, !!seenAt) }))
    .sort((a, b) => getOrder(a).localeCompare(getOrder(b)));

  return (
    <section aria-labelledby="my-places-title" className="space-y-3">
      <h2 id="my-places-title" className="font-display text-[28px] font-bold leading-8 text-olimpics-green-deep">
        {places.some(({ childName }) => !childName) ? t('Onde você compete') : t('Onde cada criança compete')}
      </h2>
      <ul className="grid items-start gap-4 md:grid-cols-2">
        {cards.map(({ item, activity }) => {
          const Card = (item.kind && PLACE_CARDS[item.kind]) ?? PlaceCard;
          return (
            <ErrorBoundary key={`${item.athleteId}-${item.modality.id}`} fallback={null}>
              <li><Card item={item} activity={activity} seenAt={seenAt} /></li>
            </ErrorBoundary>
          );
        })}
      </ul>
    </section>
  );
}

/** Pelo dia e pela hora da prova. O que ainda não tem dia fica no fim. */
const getOrder = ({ item: { modality, plan, place }, activity }: PlaceCardProps) =>
  `${activity?.dia ?? '9'} ${plan.times?.[place.heat] ?? activity?.horario_inicio ?? ''} ${modality.nome}`;
