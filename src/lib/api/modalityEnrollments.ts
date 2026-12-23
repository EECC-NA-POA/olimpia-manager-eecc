import { supabase } from '@/lib/supabase';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { isWoman } from '@/lib/gender';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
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

const summarize = (results: PromiseSettledResult<number>[]): BatchResult => ({
  saved: results.reduce((total, result) => total + (result.status === 'fulfilled' ? result.value : 0), 0),
  failures: results.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(({ reason }) => reason),
});

const insertEnrollments = async (rows: object[]) => {
  const { error } = await supabase.from('inscricoes_modalidades').insert(rows);
  if (error) throw error;
  return rows.length;
};

/** Uma inscrição recusada derruba o envio inteiro: nesse caso cada uma vai sozinha */
const createEnrollments = async (rows: object[]): Promise<BatchResult> => {
  if (rows.length === 0) return { saved: 0, failures: [] };
  try {
    return { saved: await insertEnrollments(rows), failures: [] };
  } catch (error) {
    const wasRefusedByServer = !!(error as { code?: string }).code;
    if (rows.length === 1 || !wasRefusedByServer) return { saved: 0, failures: rows.map(() => error) };
    return summarize(await Promise.allSettled(rows.map(row => insertEnrollments([row]))));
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

  const [reopened, created] = await Promise.all([
    Promise.allSettled(toReopen.map(async id => {
      await updateModalityStatus(previousIds.get(id)!, 'confirmado', '');
      return 1;
    })).then(summarize),
    createEnrollments(toCreate.map(athleteId => ({
      atleta_id: athleteId,
      modalidade_id: modalityId,
      evento_id: eventId,
      status: 'confirmado',
      data_inscricao: new Date().toISOString(),
      inscrito_por: enrolledBy,
      tipo_inscricao: enrollmentType,
    }))),
  ]);

  return {
    saved: reopened.saved + created.saved,
    failures: [...reopened.failures, ...created.failures],
    alreadyEnrolled: athleteIds.length - missing.length,
  };
}

/** Apaga as inscrições. Sem permissão o banco não acusa erro, só não apaga: por isso conta o que voltou. */
export async function removeEnrollments(enrollmentIds: number[]): Promise<BatchResult> {
  const parts: number[][] = [];
  for (let start = 0; start < enrollmentIds.length; start += 100) parts.push(enrollmentIds.slice(start, start + 100));

  const { saved, failures } = summarize(await Promise.allSettled(parts.map(async part => {
    const { data, error } = await supabase.from('inscricoes_modalidades').delete().in('id', part).select('id');
    if (error) throw error;
    return data.length;
  })));

  const notRemoved = enrollmentIds.length - saved;
  return { saved, failures: Array.from({ length: notRemoved }, (_, index) => failures[index] ?? failures[0] ?? { code: '42501' }) };
}

export interface ConfirmedAthlete {
  id: string;
  name: string;
  branchId: string | null;
  branchName: string;
  /** Vazio quando o cadastro não diz */
  isWoman?: boolean;
}

/** Quem tem inscrição confirmada na modalidade. `filialIds` undefined = evento inteiro. */
export async function fetchConfirmedAthletes(eventId: string, modalityId: number, filialIds?: string[]): Promise<ConfirmedAthlete[]> {
  const rows = await fetchAllPages<any>((from, to) => {
    let query = supabase
      .from('inscricoes_modalidades')
      .select('id, atleta_id, usuarios!inscricoes_modalidades_atleta_id_fkey!inner(nome_completo, genero, filial_id, filiais(nome))')
      .eq('evento_id', eventId)
      .eq('modalidade_id', modalityId)
      .in('status', ['confirmado', 'confirmada']);
    if (filialIds) query = query.in('usuarios.filial_id', filialIds);
    return query.order('id').range(from, to);
  });

  const athletes = new Map<string, ConfirmedAthlete>(rows.map(({ atleta_id: id, usuarios: person }) => [id, {
    id,
    name: person.nome_completo,
    branchId: person.filial_id,
    branchName: person.filiais?.nome ?? '',
    isWoman: isWoman(person.genero),
  }]));
  return [...athletes.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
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
export async function fetchAthleteNumbers(eventId: string, athleteIds: string[]): Promise<Map<string, string>> {
  const payments = await fetchByIds<any>(athleteIds, (ids, from, to) =>
    supabase
      .from('pagamentos')
      .select('id, atleta_id, numero_identificador')
      .eq('evento_id', eventId)
      .in('atleta_id', ids)
      .order('id')
      .range(from, to)
  ).catch(error => {
    console.error('Falha ao buscar o número dos atletas', error);
    return [];
  });
  return new Map(payments.filter(payment => payment.numero_identificador).map(payment => [payment.atleta_id, payment.numero_identificador]));
}
