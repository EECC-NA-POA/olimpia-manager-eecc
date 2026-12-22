
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { codesInclude, fetchRoleCodes } from '@/lib/access/eventRoles';

interface ReadOnlyResult {
  isReadOnly: boolean;
  status: string | null;
  hasPrivilegedRole: boolean;
}

export function useReadOnlyEvent(userId?: string, eventId?: string | null) {
  return useQuery<ReadOnlyResult>({
    queryKey: ['read-only-event', userId, eventId],
    enabled: !!userId && !!eventId,
    queryFn: async () => {
      if (!userId || !eventId) {
        return { isReadOnly: false, status: null, hasPrivilegedRole: false };
      }

      const [eventRes, roleCodes] = await Promise.all([
        supabase
          .from('eventos')
          .select('status_evento')
          .eq('id', eventId)
          .single(),
        fetchRoleCodes(userId, eventId),
      ]);

      if (eventRes.error) throw eventRes.error;

      const status = (eventRes.data as any)?.status_evento as string;
      const isLockedStatus = ['encerrado', 'encerrado_oculto', 'suspenso'].includes(status);
      const hasPrivilegedRole = codesInclude(roleCodes, 'admin', 'organizador');

      return {
        isReadOnly: isLockedStatus && !hasPrivilegedRole,
        status: status || null,
        hasPrivilegedRole,
      };
    }
  });
}
