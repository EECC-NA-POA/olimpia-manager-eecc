import type { AuthUser } from '@/types/auth';

/**
 * Papéis (perfis_tipo.codigo) que podem abrir cada área restrita.
 * Fonte: docs/PAPEIS_E_PERMISSOES.md. Isto é só a guarda de tela: quem protege
 * os dados de verdade são as policies e RPCs do banco.
 */
const MASTER_ROLES = ['MST', 'MSTR'] as const;

export const AREA_ROLES = {
  // ORE é a variante legada de ORG
  organizador: ['ORG', 'ORE', 'ADM', ...MASTER_ROLES],
  delegacao: ['RDD', 'ORG', 'ORE', 'ADM', ...MASTER_ROLES],
} as const satisfies Record<string, readonly string[]>;

export type RestrictedArea = keyof typeof AREA_ROLES;

type UserWithRoles = Pick<AuthUser, 'papeis' | 'is_master'> | null | undefined;

export function canAccessArea(user: UserWithRoles, area: RestrictedArea): boolean {
  if (!user) return false;
  if (user.is_master) return true;
  const allowed: readonly string[] = AREA_ROLES[area];
  return user.papeis?.some(role => allowed.includes(role.codigo)) ?? false;
}
