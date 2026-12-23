import { PAIR, StageScene, StageSign } from '@/components/venue/StageScene';
import { getFirstName } from '@/lib/names';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { isBlind } from '@/lib/votes';
import type { MyPlace } from '@/lib/api/myPlaces';
import { type PlaceCardProps, PlaceFrame } from './PlaceCard';
import { describeMyPlace } from './placeText';

/** "Você é a 7ª a se apresentar" */
function getPhrase({ childName, team, isWoman, place: { lane } }: MyPlace, isWork: boolean) {
  const child = childName && getFirstName(childName);
  if (isWork) return `${child ? `O trabalho de ${child}` : 'Seu trabalho'} é o número\u00a0${lane}`;
  if (team) return `${child ? 'A' : 'Sua'} equipe é a ${lane}ª a se apresentar`;
  // Sem saber pelo cadastro, a frase não chuta
  if (isWoman === undefined) return `${child ? `A vez de ${child}` : 'Sua vez'} é a ${lane}ª`;
  return `${child ?? 'Você'} é ${isWoman ? `a ${lane}ª` : `o ${lane}º`} a se apresentar`;
}

/** Quando a pessoa se apresenta, com ela na luz. No trabalho escrito ou exposto, o número dele. */
export function CriteriaPlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place: { lane }, team, isWoman } = props.item;
  if (lane === null) return <PlaceFrame {...props} phrase={describeMyPlace(props.item)} />;

  const venue = getModalityVenue(modality, fields) as CriteriaVenue | null;
  const isWork = isWorkVenue(venue);
  return (
    <PlaceFrame {...props} phrase={getPhrase(props.item, isWork)}>
      <div className="stage-you overflow-hidden rounded-2xl">
        <StageScene place={venue} cast={team ? PAIR : [{ color: 3, isWoman: isWoman ?? lane % 2 === 1 }]} />
        <StageSign place={venue} number={lane} name={team ? 'Sua equipe' : isWork ? 'Seu trabalho' : 'Você'} next={`${lane} de ${plan.places.length}`} />
      </div>
      {isBlind(fields) && <p className="mt-3">Os jurados veem só o número, sem o nome.</p>}
    </PlaceFrame>
  );
}
