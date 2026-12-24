import { supabase } from '@/lib/supabase';
import { fetchEventBranchIds, saveEventBranches } from '@/components/event-management/event-branches/eventBranchesApi';
import { ActionError } from '@/lib/api/actionErrors';
import type { Event } from '@/lib/types/database';
import type { EventFormValues } from '../EventFormSchema';
import { toEventRow } from '../eventRow';
import { type FeeKey, resolveFee } from '../feeQuestions';
import { t } from '@/i18n/t';

export const NO_BRANCH_TEXT = t('A sua conta está sem sede. Peça para quem administra o sistema escolher a sua sede e tente de novo.');

// Function to ensure user exists in usuarios table
async function ensureUserExistsInUsuarios(userId: string) {
  try {
    // Check if user exists in usuarios table with all required fields
    const { data: existingUser, error: checkError } = await supabase
      .from('usuarios')
      .select('id, email, cadastra_eventos, confirmado, filial_id, nome_completo, telefone, tipo_documento, numero_documento, data_nascimento')
      .eq('id', userId)
      .single();
    
    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Error checking user existence:', checkError);
      throw checkError;
    }
    
    if (existingUser) {
      // Validate that user has all required fields
      const missingFields: string[] = [];
      if (!existingUser.nome_completo) missingFields.push(t('nome completo'));
      if (!existingUser.telefone) missingFields.push(t('telefone'));
      if (!existingUser.tipo_documento) missingFields.push(t('tipo de documento'));
      if (!existingUser.numero_documento) missingFields.push(t('número do documento'));
      if (!existingUser.data_nascimento) missingFields.push(t('data de nascimento'));
      
      if (missingFields.length > 0) {
        console.error('User missing required fields:', missingFields);
        throw new ActionError(t`Falta no seu cadastro: ${missingFields.join(', ')}. Complete em Perfil e tente de novo.`);
      }

      // CRITICAL: Ensure filial_id is set (required by table constraint)
      if (!existingUser.filial_id) {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        const filialToUse = authUser?.user_metadata?.filial_id;
        if (!filialToUse) throw new ActionError(NO_BRANCH_TEXT);
        
        // Update user with filial_id
        const { error: filialUpdateError } = await supabase
          .from('usuarios')
          .update({ filial_id: filialToUse })
          .eq('id', userId);
        
        if (filialUpdateError) {
          console.error('Error setting filial_id:', filialUpdateError);
          throw new ActionError(t('Não conseguimos gravar a sua sede no cadastro.'));
        }
      }

      // Ensure user has proper permissions and flags to pass RLS
      const updates: any = {};

      if (!existingUser.cadastra_eventos) {
        updates.cadastra_eventos = true;
      }
      if (existingUser.confirmado !== true) {
        updates.confirmado = true;
      }

      if (Object.keys(updates).length > 0) {
        const { error: updateError } = await supabase
          .from('usuarios')
          .update(updates)
          .eq('id', userId);
        if (updateError) {
          console.error('Error updating user flags:', updateError);
          throw updateError;
        }
      }

      return true;
    }
    
    // User doesn't exist, get auth user data to create record
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !authUser) {
      throw new ActionError(t('Entre de novo na sua conta para continuar.'));
    }
    
    // CRITICAL: Ensure filial_id is set (NOT NULL constraint)
    const filialId = authUser.user_metadata?.filial_id;
    if (!filialId) throw new ActionError(NO_BRANCH_TEXT);
    
    // Create user record in usuarios table
    const { error: insertError } = await supabase
      .from('usuarios')
      .insert({
        id: userId,
        email: authUser.email,
        nome_completo: authUser.user_metadata?.nome_completo || 'Usuário',
        telefone: authUser.user_metadata?.telefone || '',
        ddi: authUser.user_metadata?.ddi || '+55',
        tipo_documento: authUser.user_metadata?.tipo_documento || 'CPF',
        numero_documento: authUser.user_metadata?.numero_documento || '',
        genero: authUser.user_metadata?.genero || '',
        data_nascimento: authUser.user_metadata?.data_nascimento ? new Date(authUser.user_metadata.data_nascimento) : null,
        estado: authUser.user_metadata?.estado || '',
        filial_id: filialId, // Now guaranteed to be set
        cadastra_eventos: true,
        confirmado: true
      });
    
    if (insertError) {
      console.error('Error creating user record:', insertError);
      throw insertError;
    }
    return true;
    
  } catch (error) {
    console.error('Error in ensureUserExistsInUsuarios:', error);
    throw error;
  }
}

const PROFILES_ATTEMPTS = 6;
const PROFILES_DELAY_MS = 2000;

type ProfileIds = Partial<Record<string, number>>;

/** Os perfis de atleta e de administração nascem sozinhos no banco. Devolve o id de cada um pelo código do papel. */
async function waitForProfiles(eventId: string): Promise<ProfileIds> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= PROFILES_ATTEMPTS; attempt++) {
    const { data, error } = await supabase.from('perfis').select('id, perfis_tipo!inner(codigo)').eq('evento_id', eventId);
    lastError = error;
    const ids: ProfileIds = Object.fromEntries((data ?? []).map((row: any) => [row.perfis_tipo.codigo, row.id]));
    if (ids.ADM && ids.ATL) return ids;
    if (attempt < PROFILES_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, PROFILES_DELAY_MS));
  }
  throw lastError ?? new Error(t('Os perfis do evento não foram criados'));
}

/** Sem resposta do banco, o evento pode ter sido criado: procura por ele antes de dizer que não foi */
async function insertEvent(id: string, data: EventFormValues): Promise<Event> {
  const row = toEventRow(data);
  const { data: event, error } = await supabase.from('eventos').insert({ id, ...row }).select().single();
  if (!error) return event as Event;
  const { data: saved } = await supabase.from('eventos').select().eq('id', id).maybeSingle();
  if (!saved) throw error;
  // A pessoa pode ter mudado uma resposta antes de tentar de novo
  const { data: updated } = await supabase.from('eventos').update(row).eq('id', id).select().maybeSingle();
  return (updated ?? saved) as Event;
}

/** O papel de quem assiste não nasce com o evento. Só quem já administra o evento pode criar. */
async function createAudienceProfile(eventId: string): Promise<number> {
  const { data: type, error: typeError } = await supabase.from('perfis_tipo').select('id, descricao').eq('codigo', 'PGR').single();
  if (typeError) throw typeError;
  const { data: profile, error } = await supabase
    .from('perfis')
    .insert({ evento_id: eventId, perfil_tipo_id: type.id, nome: type.descricao || 'Público Geral', descricao: type.descricao })
    .select('id')
    .single();
  if (error) throw error;
  return profile.id;
}

async function saveFee(eventId: string, profileId: number | undefined, data: EventFormValues, key: FeeKey) {
  if (!profileId) throw new Error(t('Perfil não encontrado'));
  const { error } = await supabase
    .from('taxas_inscricao')
    .upsert({ evento_id: eventId, perfil_id: profileId, mostra_card: false, ...resolveFee(data, key) }, { onConflict: 'perfil_id' });
  if (error) throw error;
}

async function linkBranches(eventId: string, branchIds: string[]) {
  const { error } = await supabase.from('eventos_filiais').insert(branchIds.map(filial_id => ({ evento_id: eventId, filial_id })));
  if (!error) return;
  if (error.code !== '23505') throw error;
  // Repetido: uma tentativa anterior já gravou as sedes, e a pessoa pode ter mudado a resposta depois dela
  const linkedIds = await fetchEventBranchIds(eventId);
  await saveEventBranches(eventId, Object.fromEntries([...linkedIds, ...branchIds].map(id => [id, branchIds.includes(id)])));
}

/**
 * Quem cria administra o evento e também pode competir nele. A criação pode estar sendo
 * retomada, depois de a página fechar no meio: o que já foi gravado não se repete.
 */
async function assignCreatorRoles(eventId: string, userId: string, profiles: ProfileIds) {
  const { data: current } = await supabase.from('papeis_usuarios').select('perfil_id').eq('usuario_id', userId).eq('evento_id', eventId);
  const missing = [profiles.ADM, profiles.ATL, profiles.MST].filter(id => id && !current?.some(({ perfil_id }) => perfil_id === id));
  if (missing.length === 0) return;
  const { error } = await supabase.from('papeis_usuarios').insert(
    missing.map(perfil_id => ({ usuario_id: userId, perfil_id, evento_id: eventId }))
  );
  if (error) throw error;
}

async function enrollCreator(eventId: string, userId: string, athleteProfileId: number) {
  const { data: current } = await supabase.from('inscricoes_eventos').select('id').eq('usuario_id', userId).eq('evento_id', eventId).limit(1);
  if (current?.length) return;
  const { data: fee, error: feeError } = await supabase.from('taxas_inscricao').select('id').eq('perfil_id', athleteProfileId).single();
  if (feeError) throw feeError;
  const { error } = await supabase.from('inscricoes_eventos').insert({
    usuario_id: userId,
    evento_id: eventId,
    selected_role: athleteProfileId,
    taxa_inscricao_id: fee.id,
    data_inscricao: new Date().toISOString(),
  });
  if (error) throw error;
}

/** O que a criação grava depois do evento, com o nome que a tela mostra quando falta */
export const CREATION_STEPS = {
  profiles: t('Perfis de quem participa'),
  athleteFee: t('Valor para competir'),
  audienceFee: t('Valor para assistir'),
  branches: t('Sedes que participam'),
  creatorRoles: t('Seu acesso de administrador'),
  creatorEnrollment: t('Sua inscrição no evento'),
};

export interface CreatedEvent {
  event: Event;
  /** O que não foi gravado. O evento existe mesmo assim: criar de novo daria nome repetido. */
  missing: string[];
}

export async function createEventWithProfiles(eventId: string, data: EventFormValues, userId: string): Promise<CreatedEvent> {
  await ensureUserExistsInUsuarios(userId);
  const event = await insertEvent(eventId, data);

  const missing: string[] = [];
  const attempt = async <T>(what: string, step: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await step();
    } catch (stepError) {
      // Repetido: uma tentativa anterior, que ficou sem resposta, já tinha gravado
      if ((stepError as { code?: string }).code === '23505') return;
      console.error(`Evento criado, faltou: ${what}`, stepError);
      missing.push(what);
    }
  };

  const profiles = await attempt(CREATION_STEPS.profiles, () => waitForProfiles(event.id)) ?? {};
  await attempt(CREATION_STEPS.athleteFee, () => saveFee(event.id, profiles.ATL, data, 'athlete'));
  await attempt(CREATION_STEPS.branches, () => linkBranches(event.id, data.selectedBranches));
  if (profiles.ADM && profiles.ATL) {
    await attempt(CREATION_STEPS.creatorRoles, () => assignCreatorRoles(event.id, userId, profiles));
    await attempt(CREATION_STEPS.creatorEnrollment, () => enrollCreator(event.id, userId, profiles.ATL!));
  }
  await attempt(CREATION_STEPS.audienceFee, async () => {
    // Sem ter lido os papéis, criar este poderia repetir um que já existe
    const profileId = profiles.PGR ?? (profiles.ADM && await createAudienceProfile(event.id));
    await saveFee(event.id, profileId, data, 'audience');
  });
  return { event, missing };
}
