import type { AuthUser } from '@/types/auth';
import { getHomePath, hasRole } from './roles';
import { t } from '@/i18n/t';

export const ATHLETE_DASHBOARD = '/athlete-dashboard';

/** Nome, no menu, do painel com as modalidades, o pagamento e as crianças da pessoa. Nulo para quem só trabalha no evento. */
export function getAthleteDashboardLabel(user: Pick<AuthUser, 'papeis' | 'is_master'>): string | null {
  // Quem ainda não tem papel também usa o painel
  if (!hasRole(user, 'atleta', 'publico') && user.papeis?.length !== 0) return null;
  return getHomePath(user) === ATHLETE_DASHBOARD ? t('Início') : t('Minha inscrição');
}
