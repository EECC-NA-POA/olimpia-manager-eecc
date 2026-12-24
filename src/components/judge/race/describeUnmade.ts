import { joinNames } from '@/lib/text';
import { t } from '@/i18n/t';

/** A nota da equipe é gravada em cada atleta dela: sem atletas, não há onde gravar */
export const describeUnmade = (teams: string[]) => t`Falta a organização colocar os atletas em ${joinNames(teams)}.`;
