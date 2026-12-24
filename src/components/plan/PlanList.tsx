import { ChevronRight, ListChecks } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityGroup, ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { useAuth } from '@/contexts/AuthContext';
import { toTeamEntrant } from '@/hooks/useEntrants';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useKeptSearch } from '@/hooks/useKeptSearch';
import type { PlanItem } from '@/hooks/usePlans';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import type { Team } from '@/lib/api/teams';
import { isConfirmedEnrollment, isPendingEnrollment } from '@/lib/athleteStatus';
import { getHeatNumbers, getRunners, getUnplaced, readHeatPlan } from '@/lib/heats';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { countEntrants, countNoun, getPlanText } from '@/lib/planText';
import { isMassStart } from '@/lib/raceStart';
import { getTeamSize, isOrderMissing } from '@/lib/relay';
import { getRulesKind } from '@/lib/scoringTemplates';
import { keepNumbersTogether, matchesSearch } from '@/lib/text';
import { OrganizerLink } from './OrganizerLink';
import { getPlanPath, type PlanLinkState } from './planLinks';
import { getPlanner } from './planners';
import { t } from '@/i18n/t';

const SEARCH_FROM = 8;

/** Todas as provas do evento, começando pelo que falta montar */
export function PlanList({ items, teams }: { items: PlanItem[]; teams: Team[] }) {
  const { user, currentEventId } = useAuth();
  const isReadOnly = useReadOnlyEvent(user?.id, currentEventId).data?.isReadOnly;
  const [search, setSearch] = useKeptSearch();
  const rows = items
    .map(item => describe(item, teams))
    .filter(({ group }) => group !== null);
  const found = rows.filter(({ name }) => matchesSearch(name, search));
  // Pessoas, e não pedidos: é o que a tela de inscrições conta
  const waitingCount = new Set(items.flatMap(({ enrollments }) => enrollments).filter(({ status }) => isPendingEnrollment(status)).map(({ athleteId }) => athleteId)).size;

  return (
    <div className="space-y-4">
      {isReadOnly && <ReadOnlyNotice />}
      {rows.length === 0 && <EmptyState title={t('Nenhuma prova para montar')} description={t('As provas aparecem aqui quando o evento tiver modalidades.')} />}
      {rows.length > 0 && waitingCount > 0 && !isReadOnly && (
        <OrganizerLink section="enrollments" variant="secondary" className="h-auto w-full justify-start whitespace-normal px-3 text-left font-normal sm:w-auto">
          <ListChecks className="text-muted-foreground" aria-hidden />
          {t`${countEntrants(waitingCount, false)} esperando aprovação`}
          <ChevronRight className="ml-auto text-muted-foreground sm:ml-2" aria-hidden />
        </OrganizerLink>
      )}
      {rows.length > SEARCH_FROM && <SearchInput label={t('Buscar prova')} value={search} onChange={setSearch} />}
      {rows.length > 0 && found.length === 0 && <p className="py-8 text-center">{t('Nenhuma prova com este nome.')}</p>}
      {GROUPS.map(({ group, title, hint }) => {
        const inGroup = found.filter(row => row.group === group);
        return inGroup.length > 0 && (
          <ModalityGroup key={group} title={isReadOnly && group === 'missing' ? t('Não foram montadas') : title} count={inGroup.length} hint={hint}>
            {inGroup.map(row => <PlanRow key={row.item.modalityId} {...row} />)}
          </ModalityGroup>
        );
      })}
    </div>
  );
}

type Group = 'missing' | 'ready' | 'noRules';
const GROUPS: { group: Group; title: string; hint?: string }[] = [
  { group: 'missing', title: t('Falta montar') },
  { group: 'ready', title: t('Montadas') },
  { group: 'noRules', title: t('Sem regras ainda'), hint: t('Para montar, faltam as regras de pontuação.') },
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
  const isTogether = isMassStart(item);
  const unordered = kind === 'race' ? ownTeams.filter(team => isOrderMissing(team, plan, getTeamSize(fields))).length : 0;
  const count = ids.length > 0 ? countEntrants(ids.length, isTeam) : isTeam ? t('Nenhuma equipe montada') : t('Ninguém confirmado ainda');
  return {
    item,
    name: getModalityLabel(modality),
    group: isCancelledModality(modality) ? null : !kind ? 'noRules' : !getPlanner(fields) ? null : turns > 0 || isTogether ? 'ready' : 'missing',
    text: isTogether && ids.length > 1 ? t`${count} largam juntas`
      : turns > 1 ? `${count}, ${countNoun(turns, getPlanText(fields).turn)}`
      : count,
    notes: [
      kind && turns > 0 && missing > 0 && t`${countEntrants(missing, isTeam)} sem lugar`,
      turns > 0 && unordered > 0 && t`Falta a ordem de ${countEntrants(unordered, true)}`,
      kind && turns > 0 && plan!.isDraft && t('Os atletas ainda não veem'),
    ].filter(Boolean) as string[],
  };
}

const PlanRow = ({ item, text, notes }: PlanRowData) => (
  <ModalityRow modality={item.modality} fields={item.fields} to={getPlanPath(item.modalityId)} state={{ fromList: true } satisfies PlanLinkState} isCompact detail={keepNumbersTogether(text)}>
    {notes.map(note => <span key={note} className="block font-medium text-olimpics-orange-strong">{keepNumbersTogether(note)}</span>)}
  </ModalityRow>
);
