import { supabase } from '@/lib/supabase';
import { codesInclude, fetchRoleCodes } from '@/lib/access/eventRoles';

export interface PermissionValidationResult {
  isValid: boolean;
  role: 'admin' | 'delegacao' | null;
  filialId: string | null;
  errorMessage?: string;
}

/**
 * Validates if the current user has permission to manage representatives
 * (RDD da própria filial, ou ADM), pelo código do papel
 */
export const validateRepresentativePermission = async (eventId: string, expectedFilialId?: string): Promise<PermissionValidationResult> => {
  
  try {
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('User authentication failed:', userError);
      return {
        isValid: false,
        role: null,
        filialId: null,
        errorMessage: 'Usuário não autenticado'
      };
    }

    // Get user's profile information
    const { data: userProfile, error: profileError } = await supabase
      .from('usuarios')
      .select('filial_id')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Error fetching user profile:', profileError);
      return {
        isValid: false,
        role: null,
        filialId: null,
        errorMessage: 'Erro ao buscar perfil do usuário'
      };
    }

    let roleCodes: string[];
    try {
      roleCodes = await fetchRoleCodes(user.id, eventId);
    } catch (rolesError) {
      console.error('Error fetching user roles:', rolesError);
      return {
        isValid: false,
        role: null,
        filialId: userProfile?.filial_id || null,
        errorMessage: 'Erro ao verificar permissões'
      };
    }

    // Quem é as duas coisas vale como administração
    const role = codesInclude(roleCodes, 'admin')
      ? 'admin'
      : codesInclude(roleCodes, 'delegacao') ? 'delegacao' : null;

    if (!role) {
      return {
        isValid: false,
        role: null,
        filialId: userProfile?.filial_id || null,
        errorMessage: 'Você não possui permissão para gerenciar representantes. É necessário ter o perfil "Representante de Delegação" ou "Administração".'
      };
    }

    if (role === 'delegacao' && expectedFilialId && userProfile?.filial_id !== expectedFilialId) {
      return {
        isValid: false,
        role,
        filialId: userProfile?.filial_id || null,
        errorMessage: 'Você só pode gerenciar representantes da sua própria filial.'
      };
    }

    return {
      isValid: true,
      role,
      filialId: userProfile?.filial_id || null
    };

  } catch (error) {
    console.error('Exception in validateRepresentativePermission:', error);
    return {
      isValid: false,
      role: null,
      filialId: null,
      errorMessage: 'Erro inesperado ao validar permissões'
    };
  }
};