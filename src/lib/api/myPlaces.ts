import type { EventModality } from '@/hooks/useEventModalities';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { isWoman } from '@/lib/gender';
import { isGameKey } from '@/lib/gameKeys';
import { closeGaps, getRunners, type HeatPlan, isDone, type Place, readHeatPlan, toPlaces } from '@/lib/heats';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { getAskedStart } from '@/lib/raceStart';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
import { fetchModels } from './heatPlan';
import { readAthleteNumbers } from './modalityEnrollments';
import { fetchAthleteScores, type Score } from './scores';

/** Onde a pessoa logada, ou uma criança dela, compete em uma modalidade */
export interface MyPlace {
  athleteId: string;
  /** Só quando é de uma criança */
  childName?: string;
  /** Vazio quando o cadastro não diz */
  isWoman?: boolean;
  /** O número no peito, na prova sem raias */
  number?: string;
  modality: Pick<EventModality, 'id' | 'nome' | 'categoria' | 'tipo_modalidade' | 'tipo_pontuacao' | 'faixa_etaria'>;
  /** Na prova de equipe, a equipe dela */
  team?: { id: number; name: string };
  /** O id que está na montagem: o da pessoa ou, na prova de equipe, o da equipe */
  entrantId: string;
  kind: TemplateKind | null;
  /** As regras da pontuação, na ordem da ficha */
  fields: CampoModelo[];
  plan: HeatPlan;
  /** O que ainda falta: a final, para quem está nela. Nos jogos é o primeiro, e os outros estão em `plan.places`. */
  place: Place;
  /** As notas que a pessoa já tem nesta modalidade, de todos os juízes */
  scores: Score[];
  /** Nos jogos de equipe, o nome de cada uma pelo id. Vazio quando o banco não deixa o atleta ler as outras. */
  teamNames: Record<string, string>;
}

/**
 * Jeitos de ganhar em que a fila anda quando alguém desiste. A vez de hoje depende da inscrição dos outros:
 * se o banco não deixar o atleta ler, a raia fica nula e aparece só o grupo. Nos outros, o lugar é fixo.
 */
const CLOSED_QUEUES: (TemplateKind | null)[] = ['attempts', 'height'];

/** A prova em que todos largam juntos: não há o que montar, e o lugar é a largada */
const TOGETHER: HeatPlan = { size: 0, places: [], isDraft: false };

interface EnrollmentRow {
  atleta_id: string;
  modalidade_id: number;
  status: string;
}

/** A fila como está hoje: quem desistiu sai e os de trás andam. Sem saber de alguém do grupo, a vez de ninguém dali é certa. */
export function advanceQueue(plan: HeatPlan, enrollments: EnrollmentRow[]): HeatPlan {
  const known = new Set(enrollments.map(({ atleta_id: id }) => id));
  const confirmed = new Set(enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ atleta_id: id }) => id));
  const isUnknown = ({ id }: Place) => !known.has(id);
  const unsure = new Set(plan.places.filter(isUnknown).map(({ heat }) => heat));
  return {
    ...plan,
    places: closeGaps(plan.places.filter(place => confirmed.has(place.id) || isUnknown(place)))
      .map(place => unsure.has(place.heat) ? { ...place, lane: null } : place),
  };
}

/** No xadrez, a mesa de cada rodada está na nota: aparece também sem montagem mostrada e para quem chegou depois */
const NO_PLAN: HeatPlan = { size: 0, places: [], isDraft: false };

/** Quem já tem nota na fase não precisa mais saber o lugar. Nos jogos há um lugar por jogo: quem sabe os que faltam é o cartão deles. */
function findPlace(kind: TemplateKind | null, plan: HeatPlan, scores: Score[], id: string): Place | undefined {
  const own = plan.places.find(place => place.id === id);
  if (kind === 'games') return own;
  if (kind === 'chess') return scores.some(({ values }) => Object.keys(values).some(isGameKey)) ? own ?? { id, heat: 1, lane: null } : scores.length === 0 ? own : undefined;
  return toPlaces(getRunners(plan, scores, [id]).filter(runner => !isDone(runner))).at(-1);
}

/**
 * Lê uma parte do bloco, das pessoas ou das modalidades destes ids. A que muda pouco (`isSteady`) não é relida toda vez.
 * Se só uma falhar, vale o que já se sabia dela ou, na primeira vez, o `empty`: sem ele, falha o bloco.
 */
export type ReadPart = <T>(name: string, ids: (string | number)[], read: () => Promise<T>, options?: { isSteady?: boolean; empty?: T }) => Promise<T>;

/** As modalidades confirmadas de cada pessoa que já foram montadas e mostradas aos atletas */
export async function fetchMyPlaces(eventId: string, people: { id: string; childName?: string }[], readPart: ReadPart): Promise<MyPlace[]> {
  const athleteIds = people.map(({ id }) => id);
  const enrollments = (await readPart('enrollments', athleteIds, () => fetchAllPages<any>((from, to) =>
    supabase
      .from('inscricoes_modalidades')
      .select(`
        id, atleta_id, status,
        usuarios!inscricoes_modalidades_atleta_id_fkey(genero),
        modalidades!inner(id, nome, categoria, tipo_modalidade, tipo_pontuacao, faixa_etaria, status)
      `)
      .eq('evento_id', eventId)
      .in('atleta_id', athleteIds)
      .order('id')
      .range(from, to)
  ), { isSteady: true })).filter(({ status, modalidades }) => isConfirmedEnrollment(status) && !isCancelledModality(modalidades));

  const modalityIds = [...new Set<number>(enrollments.map(({ modalidades: { id } }) => id))];
  const models = await readPart('models', modalityIds, () => fetchModels(modalityIds));
  const mounted = [...models].flatMap(([modalityId, { fields }]) => {
    const kind = getRulesKind(fields);
    const saved = readHeatPlan(fields);
    const plan = getAskedStart(fields) === 'single' ? TOGETHER : saved && !saved.isDraft ? saved : kind === 'chess' && NO_PLAN;
    return plan ? [{ modalityId, fields, plan, kind }] : [];
  });
  if (mounted.length === 0) return [];

  const queueIds = mounted.filter(({ kind }) => CLOSED_QUEUES.includes(kind)).map(({ modalityId }) => String(modalityId));
  const teamModalities = mounted.filter(({ modalityId }) => enrollments.some(({ modalidades: { id, tipo_modalidade } }) => id === modalityId && tipo_modalidade === 'coletivo'));
  const teamGameIds = teamModalities.filter(({ kind }) => kind === 'games').map(({ modalityId }) => String(modalityId));
  const hasOpenStart = mounted.some(({ fields }) => ['single', 'heats'].includes(getAskedStart(fields) ?? ''));
  const [memberships, scores, queues, numbers, teams] = await Promise.all([
    teamModalities.length > 0 ? readPart('memberships', athleteIds, () => fetchAllPages<any>((from, to) =>
      supabase
        .from('atletas_equipes')
        .select('id, atleta_id, equipes!inner(id, nome, modalidade_id, evento_id)')
        .eq('equipes.evento_id', eventId)
        .in('atleta_id', athleteIds)
        .order('id')
        .range(from, to)
    ), { isSteady: true, empty: [] }) : [],
    readPart('scores', athleteIds, () => fetchAthleteScores(eventId, athleteIds)),
    readPart('queues', queueIds, () => fetchByIds<EnrollmentRow>(queueIds, (ids, from, to) =>
      supabase
        .from('inscricoes_modalidades')
        .select('id, atleta_id, modalidade_id, status')
        .eq('evento_id', eventId)
        .in('modalidade_id', ids)
        .order('id')
        .range(from, to)
    ), { empty: [] }),
    hasOpenStart ? readPart('numbers', athleteIds, () => readAthleteNumbers(eventId, athleteIds), { isSteady: true, empty: new Map() }) : new Map<string, string>(),
    readPart('teams', teamGameIds, () => fetchByIds<{ id: number; nome: string }>(teamGameIds, (ids, from, to) =>
      supabase.from('equipes').select('id, nome').eq('evento_id', eventId).in('modalidade_id', ids).order('id').range(from, to)
    ), { isSteady: true, empty: [] }),
  ]);
  const teamNames = Object.fromEntries(teams.map(({ id, nome }) => [id, nome]));

  return people.flatMap(({ id: athleteId, childName }) => mounted.flatMap(({ modalityId, fields, plan: saved, kind }): MyPlace[] => {
    const enrollment = enrollments.find(row => row.atleta_id === athleteId && row.modalidades.id === modalityId);
    if (!enrollment) return [];
    const { modalidades: modality, usuarios: person } = enrollment;
    const team = memberships.find(row => row.atleta_id === athleteId && row.equipes.modalidade_id === modalityId)?.equipes;
    const entrantId = team ? String(team.id) : athleteId;
    const plan = CLOSED_QUEUES.includes(kind) ? advanceQueue(saved, queues.filter(row => row.modalidade_id === modalityId)) : saved;
    const own = scores.filter(score => score.athleteId === athleteId && score.modalityId === modalityId);
    /** A largada só interessa até a pessoa ter o tempo dela */
    const start = own.length === 0 ? { id: entrantId, heat: 1, lane: null } : undefined;
    const place = plan === TOGETHER ? start : findPlace(kind, plan, own, entrantId);
    return place ? [{
      athleteId, childName, modality, entrantId, kind, fields, plan, place,
      isWoman: isWoman(person?.genero),
      number: numbers.get(athleteId),
      team: team && { id: team.id, name: team.nome },
      scores: own,
      teamNames,
    }] : [];
  }));
}
