import { differenceInYears } from 'date-fns';
import { parseDateOnly } from '@/lib/dates';

/** Até esta idade a criança é inscrita por um responsável */
export const MAX_DEPENDENT_AGE = 12;

interface ModalityRules {
  status: string | null;
  categoria: string | null;
  faixa_etaria: string | null;
  limite_vagas: number | null;
  vagas_ocupadas: number | null;
}

interface AthleteData {
  genero?: string | null;
  data_nascimento?: string | null;
}

/** Não vai acontecer. Quem já estava inscrito continua com a inscrição confirmada no banco. */
export const isCancelledModality = ({ status }: { status?: string | null }) => status === 'Cancelada';

/** "Em análise" ainda não abriu e a cancelada não vai acontecer: nenhuma das duas aparece para o atleta. */
export const isListedModality = (modality: Pick<ModalityRules, 'status'>) =>
  modality.status !== 'Em análise' && !isCancelledModality(modality);

export const hasVacancy = ({ status, limite_vagas, vagas_ocupadas }: ModalityRules) =>
  status !== 'Esgotada' && (!limite_vagas || (vagas_ocupadas ?? 0) < limite_vagas);

/** "Vôlei, feminino", para quem compete. O misto é o comum: só se escreve o que separa duas de mesmo nome. */
export function getModalityTitle({ nome, categoria }: { nome: string; categoria: string | null }): string {
  const category = categoria?.trim().toLowerCase();
  return !category || category === 'misto' ? nome : `${nome}, ${category}`;
}

/** As vagas em palavras, para quem inscreve os outros: a organização também vê a modalidade em análise */
export function getVacancyText(modality: ModalityRules): string {
  const { status, limite_vagas, vagas_ocupadas } = modality;
  if (status === 'Em análise') return 'Em análise, ainda não abriu';
  if (!hasVacancy(modality)) return 'Sem vagas';
  if (!limite_vagas) return 'Sem limite de vagas';
  const freeSpots = limite_vagas - (vagas_ocupadas ?? 0);
  return freeSpots === 1 ? 'Resta 1 vaga' : `Restam ${freeSpots} vagas`;
}

/**
 * Por que a modalidade não combina com o gênero ou a idade do atleta ("Modalidade feminina").
 * Nulo quando combina. Dado que falta, no cadastro ou na modalidade, não acusa nada.
 */
export function getModalityMismatch(
  { categoria, faixa_etaria }: Pick<ModalityRules, 'categoria' | 'faixa_etaria'>,
  { genero, data_nascimento }: AthleteData,
  today = new Date()
): string | null {
  const category = categoria?.trim().toLowerCase();
  const gender = genero?.trim().toLowerCase();
  const isSingleGender = category === 'masculino' || category === 'feminino';
  if (isSingleGender && gender && category !== gender) return `Modalidade ${category === 'masculino' ? 'masculina' : 'feminina'}`;

  const birthDate = parseDateOnly(data_nascimento);
  if (!birthDate) return null;
  const isChild = differenceInYears(today, birthDate) <= MAX_DEPENDENT_AGE;
  if (faixa_etaria === 'infantil' && !isChild) return 'Modalidade infantil';
  if (faixa_etaria === 'adulto' && isChild) return 'Modalidade de adultos';
  return null;
}

export const matchesAthlete = (...args: Parameters<typeof getModalityMismatch>) => getModalityMismatch(...args) === null;
