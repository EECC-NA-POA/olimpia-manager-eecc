import { getPolicyText } from '@/lib/api/privacyPolicy';
import { supabase } from '@/lib/supabase';

/** Grava o aceite da versão atual da política de privacidade. Exige a pessoa já logada. */
export async function registerPrivacyAcceptance(userId: string) {
  const { data: policy, error: policyError } = await supabase
    .from('termos_privacidade')
    .select('*')
    .eq('ativo', true)
    .order('data_criacao', { ascending: false })
    .limit(1)
    .single();
  if (policyError) throw policyError;

  const { error } = await supabase.from('logs_aceite_privacidade').insert({
    usuario_id: userId,
    versao_termo: policy.versao_termo,
    termo_texto: getPolicyText(policy) ?? '',
    termo_privacidade_id: policy.id,
  });
  if (error) throw error;
}
