import { LaneMini } from '@/components/venue/LaneBoard';
import { LegMini } from '@/components/venue/RelayTrack';
import { StartMini } from '@/components/venue/StartBoard';
import { useAuth } from '@/contexts/AuthContext';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { joinNames } from '@/lib/text';
import { getSavedStart } from '@/lib/raceStart';
import { getTeamSize } from '@/lib/relay';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { RaceVenue } from '@/lib/venues';
import { PlaceFrame, type PlaceCardProps } from './PlaceCard';
import { describeMyPlace } from './placeText';
import { bit, rich, t, tAs, tSaved } from '@/i18n/t';

/** Piscina e pista: as raias, com a da pessoa aberta. Sem raias, a largada e o número dela. No revezamento, o trecho. */
export function RacePlaceCard(props: PlaceCardProps) {
  const { modality, fields, plan, place: { lane }, isWoman, number, childName, athleteId, entrantId } = props.item;
  const venue = getModalityVenue(modality, fields) as RaceVenue | null;
  const start = getSavedStart(modality, fields);
  const order = plan.order?.[entrantId];
  const leg = (order?.indexOf(athleteId) ?? -1) + 1;
  const legCount = getTeamSize(fields);
  const together = fields.find(({ chave_campo: key }) => key === 'baterias')?.metadados?.larga_com ?? [];
  return (
    <PlaceFrame {...props} phrase={start === 'single' ? t('Todos largam juntos') : describeMyPlace(props.item)}>
      <div className="space-y-3">
        {start !== 'lanes' && number && <p className="text-lg">{rich`${childName ? bit`O número dela é` : bit`Seu número é`} ${<strong>{number}</strong>}.`}</p>}
        {start !== 'lanes' && <StartMini venue={venue} number={number} isWoman={isWoman} />}
        {start !== 'lanes' && together.length > 0 && <Together modality={modality} ids={together} />}
        {/* Sem saber o lugar, a pista: a mesma que quem montou viu */}
        {lane !== null && start === 'lanes' && (
          <LaneMini place={venue === 'pool' ? 'pool' : 'track'} lanes={Math.max(plan.size, lane)} you={lane} isWoman={isWoman ?? lane % 2 === 1} />
        )}
        {leg > 0 && (
          <div className="space-y-2">
            <p className="text-lg">{rich`${childName ? bit`Faz` : bit`Você faz`} o ${<strong>{bit`trecho ${leg} de ${legCount}`}</strong>}.`}</p>
            <LegMini count={legCount} you={leg} isWoman={isWoman} />
          </div>
        )}
        {leg === 0 && order?.every(Boolean) && <p className="text-lg">{rich`${childName ? bit`Está` : bit`Você está`} na ${<strong>{bit`reserva`}</strong>}.`}</p>}
      </div>
    </PlaceFrame>
  );
}

/** "Larga junto com o masculino." Só os nomes: quem são as outras pessoas, não. */
function Together({ modality, ids }: { modality: PlaceCardProps['item']['modality']; ids: number[] }) {
  const { currentEventId } = useAuth();
  const { data = [] } = useEventModalities(currentEventId!);
  const names = data.filter(({ id }) => ids.includes(id)).map(other =>
    other.nome === modality.nome && other.faixa_etaria === modality.faixa_etaria && other.categoria ? tAs('prova')`o ${tSaved(other.categoria).toLowerCase()}` : getModalityLabel(other));
  return names.length > 0 && <p>{t`Larga junto com ${joinNames(names)}.`}</p>;
}
