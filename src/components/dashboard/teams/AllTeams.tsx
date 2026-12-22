import { useId, useMemo, useState } from 'react';
import { TeamScoreCard } from '@/components/judge/score-card/components/TeamScoreCard';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import type { Team } from '@/lib/api/teams';
import { matchesSearch } from '@/lib/text';
import { SearchInput } from '../components/SearchInput';
import { getMemberCount } from './TeamCard';

interface AllTeamsProps {
  eventId: string;
  modalities: EventModality[];
  teams: Team[];
  /** A organização também lança a pontuação por aqui; a delegação só consulta */
  canScore: boolean;
}

export function AllTeams({ eventId, modalities, teams, canScore }: AllTeamsProps) {
  const id = useId();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [modalityId, setModalityId] = useState('all');
  const [branchId, setBranchId] = useState('all');

  const branches = useMemo(() => {
    const names = new Map(teams.flatMap(({ members }) => members).filter(member => member.branchId).map(member => [member.branchId!, member.branchName]));
    return [...names].sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR'));
  }, [teams]);

  const found = teams.filter(team =>
    (matchesSearch(team.name, search) || team.members.some(({ name }) => matchesSearch(name, search))) &&
    (branchId === 'all' || team.members.some(member => member.branchId === branchId))
  );
  const groups = modalities
    .filter(modality => modalityId === 'all' || modality.id.toString() === modalityId)
    .map(modality => ({ modality, teams: found.filter(team => team.modalityId === modality.id) }))
    .filter(group => group.teams.length > 0);

  if (teams.length === 0) return <p className="py-8 text-center text-muted-foreground">Nenhuma equipe no evento ainda.</p>;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-3 md:items-end">
        <SearchInput label="Buscar equipe ou atleta" value={search} onChange={setSearch} />
        <div className="space-y-2">
          <Label htmlFor={`${id}-modality`}>Modalidade</Label>
          <Select value={modalityId} onValueChange={setModalityId}>
            <SelectTrigger id={`${id}-modality`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {modalities.map(modality => (
                <SelectItem key={modality.id} value={modality.id.toString()}>{getModalityLabel(modality)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-branch`}>Sede</Label>
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger id={`${id}-branch`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {branches.map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {groups.length === 0 && <p className="py-8 text-center text-muted-foreground">Nenhuma equipe encontrada com estes filtros.</p>}
      {groups.map(({ modality, teams: modalityTeams }) => (
        <section key={modality.id} className="space-y-3">
          <h3 className="text-base font-semibold">
            {getModalityLabel(modality)}
            <span className="font-normal text-muted-foreground">: {modalityTeams.length === 1 ? '1 equipe' : `${modalityTeams.length} equipes`}</span>
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {modalityTeams.map(team => canScore && user ? (
              <TeamScoreCard
                key={team.id}
                team={{
                  equipe_id: team.id,
                  equipe_nome: team.name,
                  members: team.members.map(({ athleteId, name, number }) => ({ atleta_id: athleteId, atleta_nome: name, numero_identificador: number })),
                }}
                modalityId={modality.id}
                eventId={eventId}
                judgeId={user.id}
                scoreType={(modality.tipo_pontuacao ?? 'pontos') as 'tempo' | 'distancia' | 'pontos'}
              />
            ) : (
              <div key={team.id} className="space-y-2 rounded-xl border bg-card p-4">
                <h4 className="break-words font-semibold">{team.name}</h4>
                <p className="text-sm text-muted-foreground">{getMemberCount(team)}</p>
                <ul className="space-y-1">
                  {team.members.map(member => (
                    <li key={member.id} className="break-words">
                      {member.name}
                      {member.branchName && <span className="text-sm text-muted-foreground"> ({member.branchName})</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
