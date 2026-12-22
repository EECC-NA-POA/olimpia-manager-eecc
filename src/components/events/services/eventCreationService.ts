import { supabase } from '@/lib/supabase';
import { ActionError } from '@/lib/api/actionErrors';
import { composeEventDescription } from '@/lib/eventInfo';
import type { Event } from '@/lib/types/database';
import { EventFormValues } from '../EventFormSchema';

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
      if (!existingUser.nome_completo) missingFields.push('nome completo');
      if (!existingUser.telefone) missingFields.push('telefone');
      if (!existingUser.tipo_documento) missingFields.push('tipo de documento');
      if (!existingUser.numero_documento) missingFields.push('número do documento');
      if (!existingUser.data_nascimento) missingFields.push('data de nascimento');
      
      if (missingFields.length > 0) {
        console.error('User missing required fields:', missingFields);
        throw new ActionError(`Falta no seu cadastro: ${missingFields.join(', ')}. Complete em Perfil e tente de novo.`);
      }

      // CRITICAL: Ensure filial_id is set (required by table constraint)
      if (!existingUser.filial_id) {
        // Try to get filial from auth metadata first
        const { data: { user: authUser } } = await supabase.auth.getUser();
        const metaFilial = authUser?.user_metadata?.filial_id;
        
        let filialToUse = metaFilial;
        
        // If no filial in metadata, try to get the first available filial
        if (!filialToUse) {
          const { data: filiais, error: filiaisError } = await supabase
            .from('filiais')
            .select('id')
            .limit(1)
            .single();
          
          if (filiaisError || !filiais) {
            console.error('Could not find a filial to assign:', filiaisError);
            throw new ActionError('Escolha a sua sede no cadastro e tente de novo.');
          }
          
          filialToUse = filiais.id;
        }
        
        // Update user with filial_id
        const { error: filialUpdateError } = await supabase
          .from('usuarios')
          .update({ filial_id: filialToUse })
          .eq('id', userId);
        
        if (filialUpdateError) {
          console.error('Error setting filial_id:', filialUpdateError);
          throw new ActionError('Não conseguimos gravar a sua sede no cadastro.');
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
      throw new ActionError('Entre de novo na sua conta para continuar.');
    }
    
    // CRITICAL: Ensure filial_id is set (NOT NULL constraint)
    let filialId = authUser.user_metadata?.filial_id;
    
    if (!filialId) {
      const { data: filiais, error: filiaisError } = await supabase
        .from('filiais')
        .select('id')
        .limit(1)
        .single();
      
      if (filiaisError || !filiais) {
        console.error('Could not find a filial to assign:', filiaisError);
        throw new ActionError('Escolha a sua sede no cadastro e tente de novo.');
      }
      
      filialId = filiais.id;
    }
    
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

const orUndefined = (text: string | undefined) => text?.trim() || undefined;

const getEventRow = (data: EventFormValues) => ({
  nome: data.nome.trim(),
  descricao: composeEventDescription(data.descricao, data.info),
  tipo: data.tipo,
  data_inicio_inscricao: data.data_inicio_inscricao,
  data_fim_inscricao: data.data_fim_inscricao,
  data_inicio_evento: orUndefined(data.data_inicio_evento),
  data_fim_evento: orUndefined(data.data_fim_evento),
  status_evento: data.status_evento,
  visibilidade_publica: data.visibilidade_publica,
  has_scores: data.has_scores,
  has_attendance: data.has_attendance,
  foto_evento: orUndefined(data.foto_evento),
  pais: orUndefined(data.pais),
  estado: orUndefined(data.estado),
  cidade: orUndefined(data.cidade),
});

type ProfileIds = Partial<Record<string, number>>;

/** Os perfis do evento nascem sozinhos no banco. Devolve o id de cada um pelo código do papel. */
async function waitForProfiles(eventId: string): Promise<ProfileIds> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= PROFILES_ATTEMPTS; attempt++) {
    const { data, error } = await supabase.from('perfis').select('id, perfis_tipo!inner(codigo)').eq('evento_id', eventId);
    lastError = error;
    const ids: ProfileIds = Object.fromEntries((data ?? []).map((row: any) => [row.perfis_tipo.codigo, row.id]));
    if (ids.ADM && ids.ATL) return ids;
    if (attempt < PROFILES_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, PROFILES_DELAY_MS));
  }
  throw lastError ?? new Error('Os perfis do evento não foram criados');
}

async function saveFee(eventId: string, profileId: number | undefined, fee: EventFormValues['fees']['athlete']) {
  if (!profileId) throw new Error('Perfil não encontrado');
  const { error } = await supabase.from('taxas_inscricao').upsert({
    evento_id: eventId,
    perfil_id: profileId,
    valor: fee.isento ? 0 : fee.valor,
    isento: fee.isento,
    mostra_card: fee.mostra_card,
    pix_key: orUndefined(fee.pix_key),
    data_limite_inscricao: orUndefined(fee.data_limite_inscricao),
    contato_nome: orUndefined(fee.contato_nome),
    contato_telefone: orUndefined(fee.contato_telefone),
    link_formulario: orUndefined(fee.link_formulario),
  }, { onConflict: 'perfil_id' });
  if (error) throw error;
}

async function linkBranches(eventId: string, branchIds: string[]) {
  const { error } = await supabase.from('eventos_filiais').insert(branchIds.map(filial_id => ({ evento_id: eventId, filial_id })));
  if (error) throw error;
}

/** Quem cria administra o evento e também pode competir nele */
async function assignCreatorRoles(eventId: string, userId: string, profiles: ProfileIds) {
  const { error } = await supabase.from('papeis_usuarios').insert(
    [profiles.ADM, profiles.ATL, profiles.MST].filter(Boolean).map(perfil_id => ({ usuario_id: userId, perfil_id, evento_id: eventId }))
  );
  if (error) throw error;
}

async function enrollCreator(eventId: string, userId: string, athleteProfileId: number) {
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

export interface CreatedEvent {
  event: Event;
  /** O que não foi gravado. O evento existe mesmo assim: criar de novo daria nome repetido. */
  missing: string[];
}

export async function createEventWithProfiles(data: EventFormValues, userId: string): Promise<CreatedEvent> {
  await ensureUserExistsInUsuarios(userId);

  const { data: event, error } = await supabase.from('eventos').insert(getEventRow(data)).select().single();
  if (error) throw error;

  const missing: string[] = [];
  const attempt = async <T>(what: string, step: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await step();
    } catch (stepError) {
      console.error(`Evento criado, faltou: ${what}`, stepError);
      missing.push(what);
    }
  };

  const profiles = await attempt('Perfis de quem participa', () => waitForProfiles(event.id)) ?? {};
  await attempt('Valor para competir', () => saveFee(event.id, profiles.ATL, data.fees.athlete));
  await attempt('Valor para assistir', () => saveFee(event.id, profiles.PGR, data.fees.audience));
  await attempt('Sedes que participam', () => linkBranches(event.id, data.selectedBranches));
  if (profiles.ADM && profiles.ATL) {
    await attempt('Seu acesso de administrador', () => assignCreatorRoles(event.id, userId, profiles));
    await attempt('Sua inscrição no evento', () => enrollCreator(event.id, userId, profiles.ATL!));
  }
  return { event: event as Event, missing };
}
