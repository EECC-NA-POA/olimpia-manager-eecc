import { QueueMini } from '@/components/venue/FieldQueue';
import type { MarkPlace } from '@/components/venue/MarksVenue';
import { getHeatNumbers, getHeatRunners } from '@/lib/heats';
import { countEntrants } from '@/lib/planText';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { PlaceFrame, type PlaceCardProps } from './PlaceCard';
import { t } from '@/i18n/t';

/** Saltos e lançamentos: em que grupo e em que vez a pessoa é chamada. Nunca "4º", que parece colocação. */
export function FieldPlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place: { heat, lane }, isWoman } = props.item;
  const count = getHeatRunners(plan.places, heat).length;
  const hasGroups = getHeatNumbers(plan.places).length > 1;
  // Sem saber o lugar, o mesmo campo que quem montou viu
  const venue = (getModalityVenue(modality, fields) as MarkPlace | null) ?? 'sector';
  const turn = lane === null ? countEntrants(count, false) : t`vez ${lane} de ${count}`;
  return (
    <PlaceFrame {...props} phrase={hasGroups ? t`Grupo ${heat}, ${turn}` : lane === null ? t`Fila com ${turn}` : t`Vez ${lane} de ${count}`}>
      {lane !== null && <QueueMini place={venue} count={count} you={lane} isWoman={isWoman ?? lane % 2 === 1} />}
    </PlaceFrame>
  );
}
