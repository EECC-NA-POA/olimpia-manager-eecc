import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

async function fetchCanCreateEvents(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('usuarios').select('cadastra_eventos').eq('id', userId).maybeSingle();
  if (error) throw error;
  return String(data?.cadastra_eventos).toLowerCase() === 'true';
}

export function useCanCreateEvents() {
  const { user } = useAuth();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['can-create-events', user?.id],
    queryFn: () => fetchCanCreateEvents(user!.id),
    enabled: !!user,
  });
  return { canCreateEvents: data ?? false, isLoading, isError, refetch: () => { void refetch(); } };
}
