import { useState } from 'react';
import { ChevronRight, ListChecks } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityGroup, ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { toTeamEntrant } from '@/hooks/useEntrants';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import type { Team } from '@/lib/api/teams';
import { isConfirmedEnrollment, isPendingEnrollment } from '@/lib/athleteStatus';
import { getHeatNumbers, getRunners, getUnplaced, readHeatPlan } from '@/lib/heats';
import { countEntrants, countNoun, getPlanText } from '@/lib/planText';
import { getSavedStart } from '@/lib/raceStart';
import { getTeamSize, isOrderMissing } from '@/lib/relay';
import { getRulesKind } from '@/lib/scoringTemplates';
import { keepNumbersTogether, matchesSearch } from '@/lib/text';
import { OrganizerLink } from './OrganizerLink';
import { getPlanPath, type PlanLinkState } from './planLinks';
import { getPlanner } from './planners';

const SEARCH_FROM = 8;

/** Todas as provas do evento, começando pelo que falta montar */
export function PlanList({ items, teams }: { items: PlanItem[]; teams: Team[] }) {
  const [search, setSearch] = useState('');
  const rows = items
    .map(item => describe(item, teams))
    .filter(({ group }) => group !== null);
  const found = rows.filter(({ name }) => matchesSearch(name, search));
  const waitingCount = items.flatMap(({ enrollments }) => enrollments).filter(({ status }) => isPendingEnrollment(status)).length;

  return (
    <div className="space-y-4">
      {rows.length === 0 && <EmptyState title="Nenhuma prova para montar" description="As provas aparecem aqui quando o evento tiver modalidades." />}
      {rows.length > 0 && waitingCount > 0 && (
        <OrganizerLink section="enrollments" variant="secondary" className="h-auto w-full justify-start whitespace-normal px-3 text-left font-normal sm:w-auto">
          <ListChecks className="text-muted-foreground" aria-hidden />
          {countNoun(waitingCount, { one: 'inscrição', many: 'inscrições' })} esperando aprovação
          <ChevronRight className="ml-auto text-muted-foreground sm:ml-2" aria-hidden />
        </OrganizerLink>
      )}
      {rows.length > SEARCH_FROM && <SearchInput label="Buscar prova" value={search} onChange={setSearch} />}
      {rows.length > 0 && found.length === 0 && <p className="py-8 text-center">Nenhuma prova com este nome.</p>}
      {GROUPS.map(({ group, title }) => {
        const inGroup = found.filter(row => row.group === group);
        return inGroup.length > 0 && (
          <ModalityGroup key={group} title={title} count={inGroup.length}>
            {inGroup.map(row => <PlanRow key={row.item.modalityId} {...row} />)}
          </ModalityGroup>
        );
      })}
    </div>
  );
}

type Group = 'missing' | 'ready' | 'noRules';
const GROUPS: { group: Group; title: string }[] = [
  { group: 'missing', title: 'Falta montar' },
  { group: 'ready', title: 'Montadas' },
  { group: 'noRules', title: 'Sem regras ainda' },
];

interface PlanRowData {
  item: PlanItem;
  name: string;
  /** Nulo quando esta modalidade não se monta */
  group: Group | null;
  text: string;
  /** O que falta e se resolve na tela desta prova */
  notes: string[];
}

function describe(item: PlanItem, teams: Team[]): PlanRowData {
  const { modality, fields, enrollments } = item;
  const kind = getRulesKind(fields);
  const isTeam = isTeamModality(modality);
  const confirmed = enrollments.filter(({ status }) => isConfirmedEnrollment(status));
  const ownTeams = isTeam ? teams.filter(({ modalityId }) => modalityId === modality.id).map(toTeamEntrant) : [];
  const ids = isTeam ? ownTeams.map(({ id }) => id) : confirmed.map(({ athleteId }) => athleteId);
  const plan = readHeatPlan(fields);
  const runners = getRunners(plan, [], ids);
  const missing = getUnplaced(ids.map(id => ({ id })), runners).length;
  // Nos jogos, cada um está em vários: conta pela montagem, e não por quem compete
  const turns = kind === 'games' ? new Set(plan?.places.map(({ heat }) => heat)).size : getHeatNumbers(runners).length;
  /** Todos largam juntos: não há o que montar */
  const isTogether = kind === 'race' && getSavedStart(modality, fields) === 'single';
  const unordered = kind === 'race' ? ownTeams.filter(team => isOrderMissing(team, plan, getTeamSize(fields))).length : 0;
  const count = ids.length > 0 ? countEntrants(ids.length, isTeam) : isTeam ? 'Nenhuma equipe montada' : 'Ninguém confirmado ainda';
  return {
    item,
    name: getModalityLabel(modality),
    group: !kind ? 'noRules' : !getPlanner(fields) ? null : turns > 0 || isTogether ? 'ready' : 'missing',
    text: !kind ? 'Faltam as regras de pontuação'
      : isTogether && ids.length > 1 ? `${count} largam juntas`
      : turns > 1 ? `${count}, ${countNoun(turns, getPlanText(fields).turn)}`
      : count,
    notes: [
      kind && turns > 0 && missing > 0 && `${countEntrants(missing, isTeam)} sem lugar`,
      turns > 0 && unordered > 0 && `Falta a ordem de ${countEntrants(unordered, true)}`,
      kind && turns > 0 && plan!.isDraft && 'Os atletas ainda não veem',
    ].filter(Boolean) as string[],
  };
}

const PlanRow = ({ item, text, notes }: PlanRowData) => (
  <ModalityRow modality={item.modality} fields={item.fields} to={getPlanPath(item.modalityId)} state={{ fromList: true } satisfies PlanLinkState} isCompact>
    {keepNumbersTogether(text)}
    {notes.map(note => <span key={note} className="block font-medium text-olimpics-orange-strong">{keepNumbersTogether(note)}</span>)}
  </ModalityRow>
);
