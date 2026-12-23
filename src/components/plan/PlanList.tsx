import { toTeamEntrant } from '@/hooks/useEntrants';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import type { Team } from '@/lib/api/teams';
import { isActiveEnrollment, isConfirmedEnrollment } from '@/lib/athleteStatus';
import { getHeatNumbers, getRunners, getUnplaced, readHeatPlan } from '@/lib/heats';
import { countEntrants, countNoun, getPlanText } from '@/lib/planText';
import { getSavedStart } from '@/lib/raceStart';
import { getTeamSize, isOrderMissing } from '@/lib/relay';
import { getRulesKind } from '@/lib/scoringTemplates';
import { type PlanCardData, PlanCards } from './PlanCards';
import { getPlanPath } from './planLinks';
import { PLANNERS } from './planners';

/** Todas as provas do evento, começando pelo que falta montar */
export function PlanList({ items, teams }: { items: PlanItem[]; teams: Team[] }) {
  const cards = items.map(item => describe(item, teams));
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">Montar provas</h1>
        <p>Escolha a prova e diga quem vai em cada lugar. O juiz já recebe tudo montado.</p>
      </div>
      <PlanCards
        getPath={getPlanPath}
        groups={GROUPS.map(({ group, title }) => ({ title, cards: cards.filter(card => card.group === group) }))}
        emptyText="As provas aparecem aqui quando o evento tiver modalidades."
      />
    </div>
  );
}

type Group = 'missing' | 'ready' | 'noRules';
const GROUPS: { group: Group; title: string }[] = [
  { group: 'missing', title: 'Falta montar' },
  { group: 'ready', title: 'Montadas' },
  { group: 'noRules', title: 'Sem regras ainda' },
];

interface GroupedCard extends PlanCardData {
  /** Nulo quando esta modalidade não se monta */
  group: Group | null;
}

function describe(item: PlanItem, teams: Team[]): GroupedCard {
  const { modality, fields, enrollments } = item;
  const kind = getRulesKind(fields);
  const isTeam = isTeamModality(modality);
  const confirmed = enrollments.filter(({ status }) => isConfirmedEnrollment(status));
  const waiting = isTeam ? 0 : enrollments.filter(({ status }) => isActiveEnrollment(status)).length - confirmed.length;
  const ownTeams = isTeam ? teams.filter(({ modalityId }) => modalityId === modality.id).map(toTeamEntrant) : [];
  const ids = isTeam ? ownTeams.map(({ id }) => id) : confirmed.map(({ athleteId }) => athleteId);
  const plan = readHeatPlan(fields);
  const runners = getRunners(plan, [], ids);
  const missing = getUnplaced(ids.map(id => ({ id })), runners).length;
  const turns = getHeatNumbers(runners).length;
  /** Todos largam juntos: não há o que montar */
  const isTogether = kind === 'race' && getSavedStart(modality, fields) === 'single';
  const unordered = kind === 'race' ? ownTeams.filter(team => isOrderMissing(team, plan, getTeamSize(fields))).length : 0;
  const count = ids.length > 0 ? countEntrants(ids.length, isTeam) : isTeam ? 'Nenhuma equipe montada' : 'Ninguém confirmado ainda';
  return {
    item,
    name: getModalityLabel(modality),
    group: !kind ? 'noRules' : !PLANNERS[kind] ? null : turns > 0 || isTogether ? 'ready' : 'missing',
    text: isTogether && ids.length > 1 ? `${count} largam juntas` : turns > 1 ? `${count}, ${countNoun(turns, getPlanText(fields).turn)}` : count,
    notes: [
      kind && turns > 0 && missing > 0 && `${countEntrants(missing, isTeam)} sem lugar`,
      turns > 0 && unordered > 0 && `Falta a ordem de ${countEntrants(unordered, true)}`,
      kind && turns > 0 && plan!.isDraft && 'Os atletas ainda não veem',
      waiting > 0 && `${countNoun(waiting, { one: 'inscrição', many: 'inscrições' })} esperando aprovação`,
      !kind && 'Falta responder as perguntas da pontuação',
    ].filter(Boolean) as string[],
  };
}
