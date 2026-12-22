import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useEffect } from 'react';

type EventRole = { nome: string; codigo: string };

const groupByEvent = <T extends { evento_id: string }>(rows: T[], toRole: (row: T) => EventRole) =>
  rows.reduce<Record<string, EventRole[]>>((byEvent, row) => {
    (byEvent[row.evento_id] ??= []).push(toRole(row));
    return byEvent;
  }, {});

/**
 * Eventos com a situação da pessoa em cada um. Lança em caso de erro: mostrar
 * "nenhum evento" ou "Inscrever-se" porque a internet falhou engana.
 */
const fetchEventsForUser = async (userId: string) => {
  const { data: events, error } = await supabase
    .from('eventos')
    .select('*')
    .order('data_inicio_inscricao', { ascending: false });

  if (error) throw error;
  if (!events || events.length === 0) return [];

  const eventIds = events.map(event => event.id);

  const [userRoles, availableRoles, registrations, userBranch] = await Promise.all([
    supabase
      .from('papeis_usuarios')
      .select('evento_id, perfis!inner(nome, perfis_tipo!inner(codigo))')
      .eq('usuario_id', userId)
      .in('evento_id', eventIds),
    supabase
      .from('perfis')
      .select('id, evento_id, nome, perfis_tipo(codigo)')
      .in('evento_id', eventIds),
    supabase
      .from('inscricoes_eventos')
      .select('evento_id')
      .eq('usuario_id', userId),
    supabase
      .from('usuarios')
      .select('filial_id')
      .eq('id', userId)
      .maybeSingle(),
  ]);

  const failed = [userRoles, availableRoles, registrations, userBranch].find(result => result.error);
  if (failed) throw failed.error;

  const branchId = userBranch.data?.filial_id;
  let allowedEventIds: string[] | null = null;
  if (branchId) {
    const { data: permissions, error: permissionsError } = await supabase
      .from('eventos_filiais')
      .select('evento_id')
      .eq('filial_id', branchId);
    if (permissionsError) throw permissionsError;
    allowedEventIds = (permissions || []).map(permission => permission.evento_id);
  }

  const registeredEventIds = new Set((registrations.data || []).map(row => row.evento_id));
  const rolesByEvent = groupByEvent((userRoles.data || []) as any[], row => ({
    nome: row.perfis?.nome || '',
    codigo: row.perfis?.perfis_tipo?.codigo || '',
  }));
  const availableByEvent = groupByEvent((availableRoles.data || []) as any[], row => ({
    nome: row.nome,
    codigo: row.perfis_tipo?.codigo || '',
  }));

  return events
    .map(event => {
      const roles = rolesByEvent[event.id] || [];
      const isRegistered = registeredEventIds.has(event.id);
      return {
        ...event,
        isRegistered,
        // Quem trabalha no evento entra nele mesmo sem ter se inscrito
        canAccess: isRegistered || roles.length > 0,
        hasBranchPermission: allowedEventIds === null || allowedEventIds.includes(event.id),
        roles,
        availableRoles: availableByEvent[event.id] || [],
      };
    })
    .filter(event => event.status_evento !== 'encerrado' || event.canAccess);
};

export const useEventQuery = (userId: string | undefined, enabled: boolean = true) => {
  const query = useQuery({
    queryKey: ['events', userId],
    queryFn: () => fetchEventsForUser(userId!),
    enabled: !!userId && enabled,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',
    staleTime: 0,
  });

  // Listen for custom event to refetch when a new event is created
  useEffect(() => {
    const handleEventCreated = () => {
      query.refetch();
    };

    window.addEventListener('eventCreated', handleEventCreated);
    return () => window.removeEventListener('eventCreated', handleEventCreated);
  }, [query.refetch]);

  return {
    ...query,
    refetch: query.refetch
  };
};
