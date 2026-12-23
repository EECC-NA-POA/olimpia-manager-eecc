import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { ModalityMini } from '@/components/venue/ModalityMini';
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
import { matchesSearch } from '@/lib/text';
import { getPlanPath, type PlanLinkState } from './planLinks';
import { getPlanner } from './planners';

const SEARCH_FROM = 8;

/** Todas as provas do evento, começando pelo que falta montar */
export function PlanList({ items, teams }: { items: PlanItem[]; teams: Team[] }) {
  const [search, setSearch] = useState('');
  const cards = items
    .map(item => describe(item, teams))
    .filter(({ group }) => group !== null);
  const found = cards.filter(({ name }) => matchesSearch(name, search));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">Montar provas</h1>
        <p>Escolha a prova e diga quem vai em cada lugar. O juiz já recebe tudo montado.</p>
      </div>
      {cards.length === 0 && <EmptyState title="Nenhuma prova para montar" description="As provas aparecem aqui quando o evento tiver modalidades." />}
      {cards.length > SEARCH_FROM && <SearchInput label="Buscar prova" value={search} onChange={setSearch} />}
      {cards.length > 0 && found.length === 0 && <p className="py-8 text-center">Nenhuma prova com este nome.</p>}
      {GROUPS.map(({ group, title }) => {
        const inGroup = found.filter(card => card.group === group);
        return inGroup.length > 0 && (
          <section key={group} aria-label={title}>
            <h2 className="mb-2 text-lg font-bold">{title}</h2>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {inGroup.map(card => <li key={card.item.modalityId}><PlanCard {...card} /></li>)}
            </ul>
          </section>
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

interface PlanCardData {
  item: PlanItem;
  name: string;
  /** Nulo quando esta modalidade não se monta */
  group: Group | null;
  text: string;
  /** O que a organização ainda precisa fazer */
  notes: string[];
}

function describe(item: PlanItem, teams: Team[]): PlanCardData {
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

const PlanCard = ({ item, name, text, notes }: PlanCardData) => (
  <Link
    to={getPlanPath(item.modalityId)}
    state={{ fromList: true } satisfies PlanLinkState}
    className="flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary active:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <ModalityMini modality={item.modality} fields={item.fields} />
    <span className="min-w-0 flex-1">
      <span className="block break-words font-semibold leading-5">{name}</span>
      <span className="block text-sm">{text}</span>
      {notes.map(note => <span key={note} className="block text-sm font-medium text-olimpics-orange-strong">{note}</span>)}
    </span>
    <ChevronRight className="h-5 w-5 shrink-0 text-gray-500" aria-hidden />
  </Link>
);
