import { PAIR, StageScene, StageSign } from '@/components/venue/StageScene';
import { getFirstName } from '@/lib/names';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { isBlind } from '@/lib/votes';
import type { MyPlace } from '@/lib/api/myPlaces';
import { type PlaceCardProps, PlaceFrame } from './PlaceCard';
import { describeMyPlace } from './placeText';
import { bit, t } from '@/i18n/t';

/** "Você é a 7ª a se apresentar" */
function getPhrase({ childName, team, isWoman, place: { lane } }: MyPlace, isWork: boolean, hasGap: boolean) {
  const child = childName && getFirstName(childName);
  if (isWork) return t`${child ? bit`O trabalho de ${child}` : bit`Seu trabalho`} é o número\u00a0${lane}`;
  // Quem saiu deixou o número vago: a de número 12 pode ser a 11ª
  if (hasGap) return t`${child ? bit`${child} tem` : team ? bit`Sua equipe tem` : bit`Você tem`} o número\u00a0${lane} na ordem`;
  if (team) return t`${child ? bit`A` : bit`Sua`} equipe é a ${lane}ª a se apresentar`;
  // Sem saber pelo cadastro, a frase não chuta
  if (isWoman === undefined) return t`${child ? bit`A vez de ${child}` : bit`Sua vez`} é a ${lane}ª`;
  return t`${child ?? bit`Você`} é ${isWoman ? bit`a ${lane}ª` : bit`o ${lane}º`} a se apresentar`;
}

/** Quando a pessoa se apresenta, com ela na luz. No trabalho escrito ou exposto, o número dele. */
export function CriteriaPlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place: { lane }, team, isWoman } = props.item;
  if (lane === null) return <PlaceFrame {...props} phrase={describeMyPlace(props.item)} />;

  const venue = getModalityVenue(modality, fields) as CriteriaVenue | null;
  const isWork = isWorkVenue(venue);
  const before = plan.places.filter(place => place.lane !== null && place.lane < lane).length;
  return (
    <PlaceFrame {...props} phrase={getPhrase(props.item, isWork, before + 1 !== lane)} note={isWork ? t('Este número ainda pode mudar.') : undefined}>
      <div className="stage-you overflow-hidden rounded-2xl">
        <StageScene place={venue} cast={team ? PAIR : [{ color: 3, isWoman: isWoman ?? lane % 2 === 1 }]} />
        <StageSign place={venue} number={lane} name={team ? t('Sua equipe') : isWork ? t('Seu trabalho') : t('Você')} next={isWork ? undefined : before === 0 ? t('Ninguém se apresenta antes') : before === 1 ? t('1 apresentação antes') : t`${before} apresentações antes`} />
      </div>
      {isBlind(fields) && <p className="mt-3">{t('Os jurados veem só o número, sem o nome.')}</p>}
    </PlaceFrame>
  );
}
