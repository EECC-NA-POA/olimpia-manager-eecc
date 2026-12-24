import { onlyDigits } from "@/lib/masks";
import { matchesSearch } from "@/lib/text";
import type { EnrolledUser } from "../types/enrollmentTypes";
import { t } from '@/i18n/t';

export interface ModalityGroup {
  modality: string;
  total: number;
  branches: { name: string; people: EnrolledUser[] }[];
}

export const countEnrolled = (count: number) => count === 1 ? t('1 inscrito') : t`${count} inscritos`;

const compare = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base" });

const groupBy = (people: EnrolledUser[], field: "modalidade_nome" | "filial") => {
  const groups = new Map<string, EnrolledUser[]>();
  for (const person of people) groups.set(person[field], [...(groups.get(person[field]) ?? []), person]);
  return [...groups].sort(([a], [b]) => compare(a, b));
};

/** Modalidade, sede e pessoa em ordem alfabética */
export const groupByModality = (enrollments: EnrolledUser[]): ModalityGroup[] =>
  groupBy(enrollments, "modalidade_nome").map(([modality, enrolled]) => ({
    modality,
    total: enrolled.length,
    branches: groupBy(enrolled, "filial").map(([name, people]) => ({
      name,
      people: people.sort((a, b) => compare(a.nome_atleta, b.nome_atleta)),
    })),
  }));

export const filterEnrollments = (users: EnrolledUser[], searchTerm: string) => {
  // O documento é gravado só com números, e quem busca digita com pontos
  const documentTerm = /\p{L}/u.test(searchTerm) ? searchTerm : onlyDigits(searchTerm);
  return users.filter(({ nome_atleta, email, numero_documento }) =>
    [nome_atleta, email].some(text => matchesSearch(text, searchTerm)) || matchesSearch(numero_documento, documentTerm)
  );
};
