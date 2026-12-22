import { matchesSearch } from "@/lib/text";
import { EnrolledUser, GroupedEnrollments } from "../types/enrollmentTypes";

export const groupEnrollmentsByModalityAndFilial = (enrollments: EnrolledUser[]): GroupedEnrollments => {
  return enrollments.reduce((acc: GroupedEnrollments, enrollment) => {
    const { modalidade_nome, filial } = enrollment;
    
    if (!acc[modalidade_nome]) {
      acc[modalidade_nome] = {};
    }
    
    if (!acc[modalidade_nome][filial]) {
      acc[modalidade_nome][filial] = [];
    }
    
    acc[modalidade_nome][filial].push(enrollment);
    return acc;
  }, {});
};

export const filterEnrollments = (users: EnrolledUser[], searchTerm: string) =>
  users.filter(({ nome_atleta, email, numero_documento }) =>
    [nome_atleta, email, numero_documento].some(text => matchesSearch(text, searchTerm))
  );
