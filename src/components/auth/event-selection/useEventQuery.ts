import { useQuery } from '@tanstack/react-query';
import { differenceInYears } from 'date-fns';
import { MAX_DEPENDENT_AGE } from '@/components/auth/types/form-types';
import { parseDateOnly } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { useEffect } from 'react';
import type { PerfilTipo } from '@/lib/types/database';

type EventRole = { nome: string; codigo: string };

/** Uma forma de se inscrever no evento, já com o perfil e a taxa que serão gravados */
export interface EnrollmentOption {
  codigo: PerfilTipo;
  perfilId: number;
  taxaId: number;
  /** Zero quando é gratuito */
  valor: number;
}

const ENROLLMENT_CODES: PerfilTipo[] = ['ATL', 'PGR'];

/** Só entra perfil com taxa configurada: sem ela, o banco não aceita a inscrição */
const buildEnrollmentOptions = (eventId: string, codes: PerfilTipo[], profiles: any[], fees: any[]): EnrollmentOption[] =>
  codes.flatMap(codigo => {
    const profile = profiles.find(row => row.evento_id === eventId && row.perfis_tipo?.codigo === codigo);
    const fee = profile && fees.find(row => row.perfil_id === profile.id);
    return fee
      ? [{ codigo, perfilId: profile.id, taxaId: fee.id, valor: fee.isento ? 0 : Number(fee.valor) || 0 }]
      : [];
  });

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

  const [userRoles, profiles, fees, registrations, person] = await Promise.all([
    supabase
      .from('papeis_usuarios')
      .select('evento_id, perfis!inner(nome, perfis_tipo!inner(codigo))')
      .eq('usuario_id', userId)
      .in('evento_id', eventIds),
    supabase
      .from('perfis')
      .select('id, evento_id, nome, perfis_tipo!inner(codigo)')
      .in('perfis_tipo.codigo', ENROLLMENT_CODES)
      .in('evento_id', eventIds),
    supabase
      .from('taxas_inscricao')
      .select('id, perfil_id, valor, isento')
      .in('evento_id', eventIds)
      .order('id', { ascending: false }),
    supabase
      .from('inscricoes_eventos')
      .select('evento_id')
      .eq('usuario_id', userId),
    supabase
      .from('usuarios')
      .select('filial_id, data_nascimento, master')
      .eq('id', userId)
      .maybeSingle(),
  ]);

  const failed = [userRoles, profiles, fees, registrations, person].find(result => result.error);
  if (failed) throw failed.error;

  const birthDate = parseDateOnly(person.data?.data_nascimento);
  const isChild = !!birthDate && differenceInYears(new Date(), birthDate) <= MAX_DEPENDENT_AGE;
  // Criança não se inscreve como Público Geral
  const allowedCodes = isChild ? ENROLLMENT_CODES.filter(codigo => codigo !== 'PGR') : ENROLLMENT_CODES;

  const isMaster = !!person.data?.master;
  const branchId = person.data?.filial_id;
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

  return events
    .map(event => {
      const roles = rolesByEvent[event.id] || [];
      const isRegistered = registeredEventIds.has(event.id);
      return {
        ...event,
        isRegistered,
        // Quem trabalha no evento entra nele mesmo sem ter se inscrito
        isParticipant: isRegistered || roles.length > 0,
        canAccess: isRegistered || roles.length > 0 || isMaster,
        userBranchId: branchId as string | null | undefined,
        hasBranchPermission: allowedEventIds === null || allowedEventIds.includes(event.id),
        roles,
        enrollmentOptions: buildEnrollmentOptions(event.id, allowedCodes, profiles.data || [], fees.data || []),
      };
    })
    .filter(event => event.isParticipant || getEnrollmentStatus(event) !== 'event_closed');
};

export const useEventQuery = (userId: string | undefined, enabled: boolean = true) => {
  const query = useQuery({
    queryKey: ['events', userId],
    queryFn: () => fetchEventsForUser(userId!),
    enabled: !!userId && enabled,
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
