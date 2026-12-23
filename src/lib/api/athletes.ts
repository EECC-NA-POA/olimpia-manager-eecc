import { supabase } from '../supabase';
import type { AthleteManagement } from '../../types/api';
import { isRefusal } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';

type PaymentStatus = AthleteManagement['status_pagamento'];

/** Uma linha por inscrição em modalidade, ou uma só para quem não tem nenhuma */
const fetchFromView = (eventId: string, filialIds?: string[]) =>
  fetchAllPages<any>((from, to) => {
    let query = supabase.from('vw_athletes_management').select('*').eq('evento_id', eventId);
    if (filialIds) query = query.in('filial_id', filialIds);
    return query.order('atleta_id').order('inscricao_id').range(from, to);
  });

const fetchRegistrations = async (eventId: string) => {
  const [registrations, audience] = await Promise.all([
    fetchAllPages<any>((from, to) =>
      supabase
        .from('inscricoes_eventos')
        .select('usuario_id, data_inscricao, selected_role')
        .eq('evento_id', eventId)
        .order('id')
        .range(from, to)
    ),
    supabase.from('perfis').select('id, perfis_tipo!inner(codigo)').eq('evento_id', eventId).eq('perfis_tipo.codigo', 'PGR'),
  ]);
  // Só diz quem é Público Geral: recusada, o painel abre sem isso
  if (audience.error && !isRefusal(audience.error)) throw audience.error;

  const audienceIds = audience.data?.map(({ id }) => id);
  return new Map<string, Pick<AthleteManagement, 'registeredAt' | 'isAudience'>>(
    registrations.map(({ usuario_id, data_inscricao, selected_role }) =>
      [usuario_id, { registeredAt: data_inscricao, isAudience: audienceIds?.includes(selected_role) }])
  );
};

const toAthletes = (rows: any[], eventId: string) => {
  const athletes = new Map<string, AthleteManagement>();

  for (const row of rows) {
    let athlete = athletes.get(row.atleta_id);
    if (!athlete) {
      athlete = {
        id: row.atleta_id,
        nome_atleta: row.nome_atleta,
        email: row.email,
        telefone: row.telefone,
        tipo_documento: row.tipo_documento,
        numero_documento: row.numero_documento,
        genero: row.genero,
        numero_identificador: row.numero_identificador,
        status_confirmacao: row.status_confirmacao,
        filial_id: row.filial_id,
        filial_nome: row.filial_nome,
        status_pagamento: (row.status_pagamento || 'pendente') as PaymentStatus,
        usuario_registrador_id: row.usuario_registrador_id,
        registrador_nome: row.registrador_nome,
        registrador_email: row.registrador_email,
        modalidades: [],
        evento_id: eventId,
      };
      athletes.set(row.atleta_id, athlete);
    }

    const enrollmentId = row.inscricao_id?.toString();
    if (row.modalidade_nome && enrollmentId && !athlete.modalidades.some(({ id }) => id === enrollmentId)) {
      athlete.modalidades.push({
        id: enrollmentId,
        modalidade: row.modalidade_nome,
        status: row.status_inscricao || 'pendente',
        justificativa_status: row.justificativa_status || '',
        inscrito_por: row.inscrito_por || null,
        tipo_inscricao: row.tipo_inscricao || null,
        inscrito_por_nome: row.inscrito_por_nome || null,
      });
    }
  }

  return athletes;
};

const PERSON_COLUMNS =
  'id, nome_completo, email, telefone, tipo_documento, numero_documento, genero, filial_id, usuario_registrador_id, filiais(nome)';

const fetchPeople = async (ids: string[], filialIds?: string[]): Promise<any[]> => {
  if (!filialIds) {
    return fetchByIds<any>(ids, (part, from, to) =>
      supabase.from('usuarios').select(PERSON_COLUMNS).in('id', part).order('id').range(from, to)
    );
  }
  // Pela sede: os ids aqui são do evento inteiro, e buscar um a um traria gente das outras delegações
  const wantedIds = new Set(ids);
  const people = await fetchAllPages<any>((from, to) =>
    supabase.from('usuarios').select(PERSON_COLUMNS).in('filial_id', filialIds).order('id').range(from, to)
  );
  return people.filter(({ id }) => wantedIds.has(id));
};

/** Quem se inscreveu no evento e a view deixou de fora */
const fetchMissingAthletes = async (ids: string[], eventId: string, filialIds?: string[]): Promise<AthleteManagement[]> => {
  if (ids.length === 0) return [];

  const people = await fetchPeople(ids, filialIds);
  if (people.length === 0) return [];

  const peopleIds = people.map(person => person.id);
  const [payments, enrollments] = await Promise.all([
    fetchByIds<any>(peopleIds, (part, from, to) =>
      supabase
        .from('pagamentos')
        .select('id, atleta_id, status, isento, numero_identificador')
        .eq('evento_id', eventId)
        .in('atleta_id', part)
        .order('id')
        .range(from, to)
    ),
    fetchByIds<any>(peopleIds, (part, from, to) =>
      supabase
        .from('inscricoes_modalidades')
        .select('id, atleta_id, status, justificativa_status, modalidades(nome)')
        .eq('evento_id', eventId)
        .in('atleta_id', part)
        .order('id')
        .range(from, to)
    ),
  ]);

  return people.map(person => {
    const payment = payments.find(({ atleta_id }) => atleta_id === person.id);
    return {
      id: person.id,
      nome_atleta: person.nome_completo,
      email: person.email,
      telefone: person.telefone,
      tipo_documento: person.tipo_documento,
      numero_documento: person.numero_documento,
      genero: person.genero,
      numero_identificador: payment?.numero_identificador,
      status_confirmacao: false,
      filial_id: person.filial_id,
      filial_nome: person.filiais?.nome ?? '',
      status_pagamento: (payment?.isento ? 'isento' : payment?.status || 'pendente') as PaymentStatus,
      usuario_registrador_id: person.usuario_registrador_id,
      modalidades: enrollments
        .filter(({ atleta_id }) => atleta_id === person.id)
        .map(enrollment => ({
          id: enrollment.id.toString(),
          modalidade: enrollment.modalidades?.nome || '',
          status: enrollment.status || 'pendente',
          justificativa_status: enrollment.justificativa_status || '',
        })),
      evento_id: eventId,
    };
  });
};

/** `filialIds` undefined = evento inteiro (organizador); lista vazia = nenhuma sede. */
export const fetchAthleteManagement = async (filialIds: string[] | undefined, eventId: string | null): Promise<AthleteManagement[]> => {
  if (!eventId || filialIds?.length === 0) return [];

  const [rows, registrations] = await Promise.all([fetchFromView(eventId, filialIds), fetchRegistrations(eventId)]);
  const athletes = toAthletes(rows, eventId);
  const missing = await fetchMissingAthletes([...registrations.keys()].filter(id => !athletes.has(id)), eventId, filialIds);

  return [...athletes.values(), ...missing].map(athlete => ({ ...athlete, ...registrations.get(athlete.id) }));
};
