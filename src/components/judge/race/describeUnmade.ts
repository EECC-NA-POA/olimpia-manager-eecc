import { joinNames } from '@/lib/names';

/** A nota da equipe é gravada em cada atleta dela: sem atletas, não há onde gravar */
export const describeUnmade = (teams: string[]) => `Falta a organização colocar os atletas em ${joinNames(teams)}.`;
