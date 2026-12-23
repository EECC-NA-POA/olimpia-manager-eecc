import { RangeMini } from '@/components/venue/TargetRange';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { describeRounds, describeTargetLane, readTargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import { PlaceFrame, type PlaceCardProps } from './PlaceCard';
import { describeMyPlace } from './placeText';

/** Arco, tiro ao alvo, boliche e argola: o alvo da pessoa e a letra dela na linha */
export function TargetPlaceCard(props: PlaceCardProps) {
  const { modality, fields, place: { lane }, isWoman } = props.item;
  const rules = readTargetRules(fields, getModalityVenue(modality, fields) as RoundVenue | null);
  return (
    <PlaceFrame {...props} phrase={describeMyPlace(props.item)}>
      {lane !== null && <RangeMini rules={rules} lane={lane} isWoman={isWoman ?? lane % 2 === 1} label={describeTargetLane(rules, lane)} />}
      <p className="mt-3">{describeRounds(rules)}</p>
    </PlaceFrame>
  );
}
