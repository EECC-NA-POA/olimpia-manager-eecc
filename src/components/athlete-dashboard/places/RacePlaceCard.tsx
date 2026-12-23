import { LaneMini } from '@/components/venue/LaneBoard';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { PlaceFrame, type PlaceCardProps } from './PlaceCard';
import { describeMyPlace } from './placeText';

/** Piscina e pista: as raias, com a da pessoa aberta. Na rua não há raia, e fica só a frase. */
export function RacePlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place: { lane }, isWoman } = props.item;
  const venue = getModalityVenue(modality, fields);
  return (
    <PlaceFrame {...props} phrase={describeMyPlace(props.item)}>
      {lane !== null && (venue === 'pool' || venue === 'track') && (
        <LaneMini place={venue} lanes={Math.max(plan.size, lane)} you={lane} isWoman={isWoman ?? lane % 2 === 1} />
      )}
    </PlaceFrame>
  );
}
