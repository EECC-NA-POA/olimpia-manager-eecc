import { usePlans } from '@/hooks/usePlans';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { getHeatNumbers, getHeatRunners, getRunners, readHeatPlan } from '@/lib/heats';
import { joinNames } from '@/lib/text';
import { countEntrants, countNoun, getPlanText } from '@/lib/planText';
import { getSavedStart, getStartGroup, nameRaces } from '@/lib/raceStart';
import { bit, t } from '@/i18n/t';

/** Quem sai na mesma largada, contando as outras provas que largam junto com esta */
export function StartGroupNote({ eventId, modalityId }: { eventId: string; modalityId: number }) {
  const { data = [] } = usePlans(eventId);
  const group = [modalityId, ...getStartGroup(modalityId, data)].flatMap(id => data.filter(item => item.modalityId === id));
  if (group.length < 2) return null;

  const names = nameRaces(group.map(({ modality }) => modality));
  const counts = group.map(({ modality, fields, enrollments }) => {
    const ids = enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
    if (getSavedStart(modality, fields) === 'single') return ids.length;
    const runners = getRunners(readHeatPlan(fields), [], ids);
    return getHeatRunners(runners, getHeatNumbers(runners)[0]).length;
  });
  const hasWaves = group.some(({ modality, fields }) => getSavedStart(modality, fields) === 'heats');
  return (
    <p className="rounded-lg bg-primary/10 p-3 text-sm">
      <strong className="block text-base">{t`${hasWaves ? bit`Na ${getPlanText(group[0].fields).turn.one} 1` : bit`Na largada`}, ${countEntrants(counts.reduce((sum, count) => sum + count, 0), false)}`}</strong>
      {t`Largam juntos: ${joinNames(names.map(({ name }, index) => `${name} (${countNoun(counts[index], { one: t('pessoa'), many: t('pessoas') })})`))}.`}
    </p>
  );
}
