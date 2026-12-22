import { useQuery } from "@tanstack/react-query";
import { codesInclude, fetchRoleCodes } from "@/lib/access/eventRoles";

export const useUserRoleCheck = (userId: string | undefined, eventId: string | null) => {
  return useQuery({
    queryKey: ['user-role-check', userId, eventId],
    queryFn: async () => {
      const roleCodes = await fetchRoleCodes(userId!, eventId!);

      return {
        roleCodes,
        hasRoles: roleCodes.length > 0,
        isOrganizer: codesInclude(roleCodes, 'organizador', 'admin'),
        isRepresentante: codesInclude(roleCodes, 'delegacao'),
        isFilosofoMonitor: codesInclude(roleCodes, 'monitor'),
      };
    },
    enabled: !!userId && !!eventId,
  });
};
