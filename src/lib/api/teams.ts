import { isWoman } from '@/lib/gender';
import { supabase } from '@/lib/supabase';
import { ActionError } from './actionErrors';
import { fetchAllPages, fetchByIds, fetchWithGender, withoutRefused } from './fetchAllPages';
import { bit, t } from '@/i18n/t';

export interface TeamMember {
  /** Linha que liga a pessoa à equipe */
  id: number;
  athleteId: string;
  name: string;
  branchId: string | null;
  branchName: string;
  number?: string;
  /** Sem resposta no cadastro, não existe */
  isWoman?: boolean;
}

export interface Team {
  id: number;
  name: string;
  modalityId: number;
  /** Sede de quem criou a equipe */
  creatorBranchId: string | null;
  members: TeamMember[];
}

/** O bastante para colocar gente nela */
export type TeamKey = Pick<Team, 'id' | 'name' | 'modalityId'>;

const compareNames = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });

/** Todas as equipes do evento, com quem está em cada uma */
export async function fetchTeams(eventId: string): Promise<Team[]> {
  const rows = await fetchWithGender(gender => fetchAllPages<any>((from, to) =>
    supabase
      .from('equipes')
      .select(`id, nome, modalidade_id, created_by, atletas_equipes(id, atleta_id, usuarios(nome_completo, ${gender}filial_id, filiais(nome)))`)
      .eq('evento_id', eventId)
      .order('id')
      .range(from, to)
  ));

  const [creators, payments] = await Promise.all([
    fetchByIds<any>(rows.map(({ created_by }) => created_by), (ids, from, to) =>
      supabase.from('usuarios').select('id, filial_id').in('id', ids).order('id').range(from, to)
    ),
    withoutRefused(fetchByIds<any>(rows.flatMap(({ atletas_equipes }) => atletas_equipes.map(({ atleta_id }: any) => atleta_id)), (ids, from, to) =>
      supabase
        .from('pagamentos')
        .select('id, atleta_id, numero_identificador')
        .eq('evento_id', eventId)
        .in('atleta_id', ids)
        .order('id')
        .range(from, to)
    )),
  ]);
  const creatorBranches = new Map(creators.map(({ id, filial_id }) => [id, filial_id]));
  const numbers = new Map(payments.map(({ atleta_id, numero_identificador }) => [atleta_id, numero_identificador]));

  return rows
    .map(row => ({
      id: row.id,
      name: row.nome,
      modalityId: row.modalidade_id,
      creatorBranchId: creatorBranches.get(row.created_by) ?? null,
      members: row.atletas_equipes
        .map(({ id, atleta_id, usuarios: person }: any): TeamMember => ({
          id,
          athleteId: atleta_id,
          name: person?.nome_completo || t('Nome não disponível'),
          branchId: person?.filial_id ?? null,
          branchName: person?.filiais?.nome ?? '',
          number: numbers.get(atleta_id) || undefined,
          isWoman: isWoman(person?.genero),
        }))
        .sort(compareNames),
    }))
    .sort(compareNames);
}

export async function createTeam({ name, eventId, modalityId, userId }: { name: string; eventId: string; modalityId: number; userId: string }): Promise<TeamKey> {
  const { data, error } = await supabase
    .from('equipes')
    .insert({ nome: name, evento_id: eventId, modalidade_id: modalityId, created_by: userId })
    .select('id')
    .single();
  if (error) throw error;
  return { id: data.id, name, modalityId };
}

/** Cada pessoa fica em uma equipe só por modalidade: confere na hora, porque a lista da tela pode estar velha */
export async function addTeamMembers(team: TeamKey, eventId: string, athleteIds: string[]) {
  const memberships = await fetchByIds<any>(athleteIds, (ids, from, to) =>
    supabase
      .from('atletas_equipes')
      .select('id, usuarios(nome_completo), equipes!inner(nome, modalidade_id, evento_id)')
      .eq('equipes.evento_id', eventId)
      .eq('equipes.modalidade_id', team.modalityId)
      .in('atleta_id', ids)
      .order('id')
      .range(from, to)
  );
  if (memberships.length > 0) {
    const [{ usuarios: person, equipes: currentTeam }] = memberships;
    throw new ActionError(t`${person?.nome_completo || bit`Uma das pessoas`} já está na equipe ${currentTeam.nome}. A lista foi atualizada: confira e tente de novo.`);
  }

  const { error } = await supabase
    .from('atletas_equipes')
    .insert(athleteIds.map(athleteId => ({ equipe_id: team.id, atleta_id: athleteId })));
  if (error) throw error;
}

/** Sem permissão o banco não acusa erro, só não apaga nada */
export async function removeTeamMember(memberId: number) {
  const { data, error } = await supabase.from('atletas_equipes').delete().eq('id', memberId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new ActionError(t('Esta pessoa já tinha saído da equipe ou você não pode mudar esta equipe.'));
}

export async function deleteTeam(teamId: number) {
  const { data: members, error: membersError } = await supabase
    .from('atletas_equipes')
    .delete()
    .eq('equipe_id', teamId)
    .select('atleta_id');
  if (membersError) throw membersError;

  const { data, error } = await supabase.from('equipes').delete().eq('id', teamId).select('id');
  if (!error && data.length > 0) return;

  // A equipe ficou: devolve quem estava nela
  if (members.length > 0) {
    const { error: restoreError } = await supabase
      .from('atletas_equipes')
      .insert(members.map(({ atleta_id }) => ({ equipe_id: teamId, atleta_id })));
    if (restoreError) {
      console.error('Falha ao devolver os atletas à equipe', restoreError);
      throw new ActionError(t('A equipe continua, mas os atletas saíram dela. Coloque de novo quem faltar.'));
    }
  }
  throw error ?? new ActionError(t('Esta equipe já tinha sido excluída ou você não pode mudá-la.'));
}
