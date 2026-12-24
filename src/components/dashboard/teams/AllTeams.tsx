import { type ReactNode, useMemo, useState } from 'react';
import { QueueNotice } from '@/components/judge/QueueNotice';
import { TeamScores } from '@/components/judge/TeamScores';
import { Button } from '@/components/ui/button';
import { RowBox } from '@/components/ui/row-box';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { ScoreQueueProvider } from '@/hooks/useScoreQueue';
import { useScoringModel } from '@/hooks/useScoring';
import type { Team } from '@/lib/api/teams';
import { getScoringFields } from '@/lib/scoring';
import { matchesSearch } from '@/lib/text';
import { EmptyState } from '../components/EmptyState';
import { ExpandableRow } from '../components/ListRow';
import { SearchInput } from '../components/SearchInput';
import { TeamPeople } from './TeamPeople';
import { getTeamCount, getTeamDetail } from './teamText';
import { bit, t } from '@/i18n/t';

const ALL = 'all';

interface AllTeamsProps {
  eventId: string;
  modalities: EventModality[];
  teams: Team[];
  /** A organização também lança a pontuação por aqui; a delegação só consulta */
  canScore: boolean;
}

export function AllTeams(props: AllTeamsProps) {
  const { user } = useAuth();
  if (!props.canScore || !user) return <TeamList {...props} />;
  return (
    <ScoreQueueProvider key={`${user.id}:${props.eventId}`} eventId={props.eventId} judgeId={user.id}>
      <div className="space-y-5">
        <QueueNotice isInBar />
        <TeamList {...props} />
      </div>
    </ScoreQueueProvider>
  );
}

function TeamList({ eventId, modalities, teams, canScore }: AllTeamsProps) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [modalityId, setModalityId] = useState(ALL);
  const [branchId, setBranchId] = useState(ALL);

  const branches = useMemo(() => {
    const names = new Map(teams.flatMap(({ members }) => members).filter(member => member.branchId).map(member => [member.branchId!, member.branchName]));
    return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [teams]);

  const hasAthlete = (team: Team) => !!search.trim() && team.members.some(({ name }) => matchesSearch(name, search));
  const found = teams.filter(team =>
    (matchesSearch(team.name, search) || hasAthlete(team)) &&
    (branchId === ALL || team.members.some(member => member.branchId === branchId))
  );
  const groups = modalities
    .filter(modality => modalityId === ALL || modality.id.toString() === modalityId)
    .map(modality => ({ modality, teams: found.filter(team => team.modalityId === modality.id) }))
    .filter(group => group.teams.length > 0);

  if (teams.length === 0) {
    return <EmptyState title={t('Nenhuma equipe ainda')} description={t`Monte a primeira em ${canScore ? bit`Montar equipes` : bit`Minhas equipes`}.`} />;
  }

  const clearFilters = () => {
    setSearch('');
    setModalityId(ALL);
    setBranchId(ALL);
  };
  const modalityOptions = modalities.map(modality => ({ value: modality.id.toString(), label: getModalityLabel(modality) }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <SearchInput label={t('Buscar equipe ou atleta')} value={search} onChange={setSearch} />
        <div className="grid auto-cols-fr grid-flow-col gap-3 lg:auto-cols-[16rem]">
          <Filter label={t('Modalidade')} closedText={t('Modalidades')} allText={t('Todas as modalidades')} options={modalityOptions} value={modalityId} onChange={setModalityId} />
          <Filter label={t('Sede')} closedText={t('Sedes')} allText={t('Todas as sedes')} options={branches} value={branchId} onChange={setBranchId} />
        </div>
      </div>

      {groups.length === 0 && (
        <EmptyState title={t('Nenhuma equipe encontrada')} action={<Button variant="outline" onClick={clearFilters}>{t('Limpar filtros')}</Button>} />
      )}
      {groups.map(({ modality, teams: shownTeams }) => {
        const rows = (
          <RowBox>
            {shownTeams.map(team => (
              // Achada por um atleta, a equipe já vem aberta
              <ExpandableRow
                key={`${team.id}-${hasAthlete(team)}`}
                title={team.name}
                detail={getTeamDetail(team)}
                isPending={team.members.length === 0}
                startsOpen={hasAthlete(team)}
              >
                <TeamPeople team={team} />
              </ExpandableRow>
            ))}
          </RowBox>
        );
        return (
          <section key={modality.id} className="space-y-2">
            <h2 className="break-words font-semibold">
              {getModalityLabel(modality)}
              <span className="font-normal text-muted-foreground">: {getTeamCount(shownTeams.length)}</span>
            </h2>
            {canScore && user ? (
              <ScoredTeams
                eventId={eventId}
                judgeId={user.id}
                modalityId={modality.id}
                teams={teams.filter(team => team.modalityId === modality.id)}
                shownIds={shownTeams.map(({ id }) => id)}
              >
                {rows}
              </ScoredTeams>
            ) : rows}
          </section>
        );
      })}
    </div>
  );
}

interface FilterProps {
  label: string;
  /** O que o campo diz quando nada foi escolhido */
  closedText: string;
  allText: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

/** Com uma opção só não há o que filtrar */
const Filter = ({ label, closedText, allText, options, value, onChange }: FilterProps) => options.length < 2 ? null : (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className="min-w-0">
      <SelectValue>{value === ALL ? closedText : undefined}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      <SelectItem value={ALL}>{allText}</SelectItem>
      {options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
    </SelectContent>
  </Select>
);

interface ScoredTeamsProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  teams: Team[];
  shownIds: number[];
  /** As equipes sem a nota, para a modalidade que ainda não tem regra de pontuação */
  children: ReactNode;
}

function ScoredTeams({ children, ...props }: ScoredTeamsProps) {
  const { data: model } = useScoringModel(props.modalityId);
  const hasRule = model === undefined || getScoringFields(model?.fields ?? []).length > 0;
  if (hasRule) return <TeamScores {...props} canEdit seesPanel />;

  return (
    <>
      <p className="text-sm font-medium text-amber-800">{t('Falta a regra de pontuação desta modalidade. Ela fica em Administração, Regras de Pontuação.')}</p>
      {children}
    </>
  );
}
