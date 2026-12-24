import { supabase } from '@/lib/supabase';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { isWoman } from '@/lib/gender';
import { fetchAllPages, fetchByIds, fetchWithGender } from './fetchAllPages';
import { updateModalityStatus } from './modalities';

export type EnrollmentType = 'organizador' | 'delegacao';

export interface ModalityEnrollment {
  id: number;
  atleta_id: string;
  status: string;
}

export interface BatchResult {
  saved: number;
  failures: unknown[];
}

const COLUMNS = 'id, atleta_id, status';

/** Todas as inscrições na modalidade, inclusive canceladas e reprovadas */
export const fetchModalityEnrollments = (eventId: string, modalityId: number) =>
  fetchAllPages<ModalityEnrollment>((from, to) =>
    supabase
      .from('inscricoes_modalidades')
      .select(COLUMNS)
      .eq('evento_id', eventId)
      .eq('modalidade_id', modalityId)
      .order('id')
      .range(from, to)
  );

interface EnrollFailure {
  athleteId: string;
  error: unknown;
}

/** Grava uma pessoa por vez e devolve quem falhou */
const saveEach = async (athleteIds: string[], save: (athleteId: string) => Promise<void>): Promise<EnrollFailure[]> => {
  const results = await Promise.allSettled(athleteIds.map(save));
  return results.flatMap((result, index) =>
    result.status === 'rejected' ? [{ athleteId: athleteIds[index], error: result.reason }] : []
  );
};

/** Uma inscrição recusada derruba o envio inteiro: nesse caso cada uma vai sozinha */
const createEnrollments = async (athleteIds: string[], common: object): Promise<EnrollFailure[]> => {
  if (athleteIds.length === 0) return [];
  const insert = async (ids: string[]) => {
    const { error } = await supabase.from('inscricoes_modalidades').insert(ids.map(id => ({ atleta_id: id, ...common })));
    if (error) throw error;
  };
  try {
    await insert(athleteIds);
    return [];
  } catch (error) {
    const wasRefusedByServer = !!(error as { code?: string }).code;
    if (athleteIds.length === 1 || !wasRefusedByServer) return athleteIds.map(athleteId => ({ athleteId, error }));
    return saveEach(athleteIds, id => insert([id]));
  }
};

interface EnrollParams {
  athleteIds: string[];
  modalityId: number;
  eventId: string;
  enrolledBy: string;
  enrollmentType: EnrollmentType;
}

/**
 * Inscreve já confirmado. Confere antes como cada pessoa está: quem já está inscrito
 * fica como está, e quem cancelou ou foi reprovado volta pela mesma inscrição.
 */
export async function enrollAthletes({ athleteIds, modalityId, eventId, enrolledBy, enrollmentType }: EnrollParams) {
  const current = await fetchByIds<ModalityEnrollment>(athleteIds, (ids, from, to) =>
    supabase
      .from('inscricoes_modalidades')
      .select(COLUMNS)
      .eq('evento_id', eventId)
      .eq('modalidade_id', modalityId)
      .in('atleta_id', ids)
      .order('id')
      .range(from, to)
  );
  const activeIds = new Set(current.filter(({ status }) => isActiveEnrollment(status)).map(({ atleta_id }) => atleta_id));
  const previousIds = new Map(current.map(({ atleta_id, id }) => [atleta_id, id]));

  const missing = athleteIds.filter(id => !activeIds.has(id));
  const toReopen = missing.filter(id => previousIds.has(id));
  const toCreate = missing.filter(id => !previousIds.has(id));

  const failed = (await Promise.all([
    saveEach(toReopen, id => updateModalityStatus(previousIds.get(id)!, 'confirmado', '')),
    createEnrollments(toCreate, {
      modalidade_id: modalityId,
      evento_id: eventId,
      status: 'confirmado',
      data_inscricao: new Date().toISOString(),
      inscrito_por: enrolledBy,
      tipo_inscricao: enrollmentType,
    }),
  ])).flat();

  return {
    saved: missing.length - failed.length,
    failures: failed.map(({ error }) => error),
    failedIds: failed.map(({ athleteId }) => athleteId),
    alreadyEnrolled: athleteIds.length - missing.length,
  };
}

/** Apaga as inscrições. Sem permissão o banco não acusa erro, só não apaga: por isso conta o que voltou. */
export async function removeEnrollments(enrollmentIds: number[]): Promise<BatchResult> {
  const parts: number[][] = [];
  for (let start = 0; start < enrollmentIds.length; start += 100) parts.push(enrollmentIds.slice(start, start + 100));

  const results = await Promise.all(parts.map(part => supabase.from('inscricoes_modalidades').delete().in('id', part).select('id')));

  const saved = results.reduce((total, { data }) => total + (data?.length ?? 0), 0);
  const error = results.find(result => result.error)?.error ?? { code: '42501' };
  return { saved, failures: Array(enrollmentIds.length - saved).fill(error) };
}

export interface ConfirmedAthlete {
  id: string;
  name: string;
  branchId: string | null;
  branchName: string;
  /** Vazio quando o cadastro não diz */
  isWoman?: boolean;
}

const toAthletes = (rows: any[]): ConfirmedAthlete[] => {
  const athletes = new Map<string, ConfirmedAthlete>(rows.map(({ atleta_id: id, usuarios: person }) => [id, {
    id,
    name: person.nome_completo,
    branchId: person.filial_id,
    branchName: person.filiais?.nome ?? '',
    isWoman: isWoman(person.genero),
  }]));
  return [...athletes.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
};

/** Quem tem inscrição confirmada na modalidade. `filialIds` undefined = evento inteiro. */
export async function fetchConfirmedAthletes(eventId: string, modalityId: number, filialIds?: string[]): Promise<ConfirmedAthlete[]> {
  const rows = await fetchWithGender(gender => fetchAllPages<any>((from, to) => {
    let query = supabase
      .from('inscricoes_modalidades')
      .select(`id, atleta_id, usuarios!inscricoes_modalidades_atleta_id_fkey!inner(nome_completo, ${gender}filial_id, filiais(nome))`)
      .eq('evento_id', eventId)
      .eq('modalidade_id', modalityId)
      .in('status', ['confirmado', 'confirmada']);
    if (filialIds) query = query.in('usuarios.filial_id', filialIds);
    return query.order('id').range(from, to);
  }));

  return toAthletes(rows);
}

/** O mesmo de `fetchNumberedAthletes`, de todas as modalidades do evento em uma leitura só */
export async function fetchEventAthletes(eventId: string): Promise<Map<number, NumberedAthlete[]>> {
  const rows = await fetchWithGender(gender => fetchAllPages<any>((from, to) =>
    supabase
      .from('inscricoes_modalidades')
      .select(`id, atleta_id, modalidade_id, usuarios!inscricoes_modalidades_atleta_id_fkey!inner(nome_completo, ${gender}filial_id, filiais(nome))`)
      .eq('evento_id', eventId)
      .in('status', ['confirmado', 'confirmada'])
      .order('id')
      .range(from, to)
  ));
  const numbers = await fetchAthleteNumbers(eventId, rows.map(({ atleta_id: id }) => id));
  const modalityIds = new Set<number>(rows.map(row => row.modalidade_id));
  return new Map([...modalityIds].map(modalityId => [
    modalityId,
    toAthletes(rows.filter(row => row.modalidade_id === modalityId)).map(athlete => ({ ...athlete, number: numbers.get(athlete.id) })),
  ]));
}

export interface NumberedAthlete extends ConfirmedAthlete {
  number?: string;
}

/** Confirmados na modalidade, com o número de cada um no evento */
export async function fetchNumberedAthletes(eventId: string, modalityId: number): Promise<NumberedAthlete[]> {
  const athletes = await fetchConfirmedAthletes(eventId, modalityId);
  const numbers = await fetchAthleteNumbers(eventId, athletes.map(({ id }) => id));
  return athletes.map(athlete => ({ ...athlete, number: numbers.get(athlete.id) }));
}

/** O número só ajuda a achar a pessoa: se a consulta falhar, a lista continua valendo sem ele */
export const fetchAthleteNumbers = (eventId: string, athleteIds: string[]): Promise<Map<string, string>> =>
  readAthleteNumbers(eventId, athleteIds).catch(error => {
    console.error('Falha ao buscar o número dos atletas', error);
    return new Map();
  });

export async function readAthleteNumbers(eventId: string, athleteIds: string[]): Promise<Map<string, string>> {
  const payments = await fetchByIds<any>(athleteIds, (ids, from, to) =>
    supabase
      .from('pagamentos')
      .select('id, atleta_id, numero_identificador')
      .eq('evento_id', eventId)
      .in('atleta_id', ids)
      .order('id')
      .range(from, to)
  );
  return new Map(payments.filter(payment => payment.numero_identificador).map(payment => [payment.atleta_id, payment.numero_identificador]));
}
