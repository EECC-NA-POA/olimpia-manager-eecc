import type { AthleteManagement } from '@/lib/api';
import { t } from '@/i18n/t';

/** Quem foi cadastrado por outra pessoa, o responsável */
export const isDependent = ({ id, usuario_registrador_id }: AthleteManagement) =>
  !!usuario_registrador_id && usuario_registrador_id !== id;

export const getAthleteNote = (athlete: AthleteManagement, isCurrentUser: boolean) =>
  isCurrentUser ? t('você') : isDependent(athlete) ? t('dependente') : '';

/** "Nº 100, você · Caxias do Sul" */
export function getAthleteLine(athlete: AthleteManagement, isCurrentUser: boolean, showBranch = true): string {
  const number = athlete.numero_identificador && t`Nº ${athlete.numero_identificador}`;
  const identity = [number, getAthleteNote(athlete, isCurrentUser)].filter(Boolean).join(', ');
  return [identity, showBranch && (athlete.filial_nome || t('Sede não informada'))].filter(Boolean).join(' · ');
}
