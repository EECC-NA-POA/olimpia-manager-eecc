import type { AthleteManagement } from '@/lib/api';

/** Quem foi cadastrado por outra pessoa, o responsável */
export const isDependent = ({ id, usuario_registrador_id }: AthleteManagement) =>
  !!usuario_registrador_id && usuario_registrador_id !== id;

export const getAthleteNote = (athlete: AthleteManagement, isCurrentUser: boolean) =>
  isCurrentUser ? 'você' : isDependent(athlete) ? 'dependente' : '';

/** "Nº 100, você · Caxias do Sul" */
export function getAthleteLine(athlete: AthleteManagement, isCurrentUser: boolean, showBranch = true): string {
  const number = athlete.numero_identificador && `Nº ${athlete.numero_identificador}`;
  const identity = [number, getAthleteNote(athlete, isCurrentUser)].filter(Boolean).join(', ');
  return [identity, showBranch && (athlete.filial_nome || 'Sede não informada')].filter(Boolean).join(' · ');
}
