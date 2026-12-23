import type { AuthUser } from '@/types/auth';

/**
 * Mapa único de papéis (perfis_tipo.codigo) → telas.
 * Fonte: docs/PAPEIS_E_PERMISSOES.md. Isto é só a guarda de tela e o menu: quem
 * protege os dados de verdade são as policies e RPCs do banco.
 *
 * Sempre decidir por código, nunca pelo nome do perfil (o nome é editável).
 */
export const ROLE_GROUPS = {
  admin: ['ADM'],
  organizador: ['ORG', 'ORE'], // ORE é a variante legada de ORG
  delegacao: ['RDD'],
  atleta: ['ATL'],
  publico: ['PGR'],
  juiz: ['JUZ'],
  monitor: ['FMON', 'FMO', 'FILOSOFO_MONITOR', 'filosofo_monitor'],
  master: ['MST', 'MSTR'],
} as const satisfies Record<string, readonly string[]>;

export type RoleGroup = keyof typeof ROLE_GROUPS;

type UserWithRoles = Pick<AuthUser, 'papeis' | 'is_master'> | null | undefined;

export function hasRole(user: UserWithRoles, ...groups: RoleGroup[]): boolean {
  if (!user) return false;
  if (user.is_master && groups.includes('master')) return true;
  return user.papeis?.some(papel =>
    groups.some(group => (ROLE_GROUPS[group] as readonly string[]).includes(papel.codigo))
  ) ?? false;
}

interface AreaConfig {
  path: string;
  /** Quem consegue abrir a tela */
  access: RoleGroup[];
  /** Quem vê o item no menu */
  menu: RoleGroup[];
}

export const AREAS = {
  organizador: { path: '/organizador', access: ['organizador', 'admin', 'master'], menu: ['organizador', 'admin'] },
  provas: { path: '/montar-provas', access: ['organizador', 'admin', 'master'], menu: ['organizador', 'admin'] },
  delegacao: { path: '/delegacao', access: ['delegacao', 'organizador', 'admin', 'master'], menu: ['delegacao'] },
  monitor: { path: '/monitor', access: ['monitor', 'organizador', 'admin', 'master'], menu: ['monitor'] },
  juiz: { path: '/judge-dashboard', access: ['juiz'], menu: ['juiz'] },
  administracao: { path: '/administration', access: ['admin'], menu: ['admin'] },
  master: { path: '/master', access: ['master'], menu: ['master'] },
} as const satisfies Record<string, AreaConfig>;

export type RestrictedArea = keyof typeof AREAS;

export const canAccessArea = (user: UserWithRoles, area: RestrictedArea): boolean =>
  hasRole(user, ...AREAS[area].access);

export const showsInMenu = (user: UserWithRoles, area: RestrictedArea): boolean =>
  hasRole(user, ...AREAS[area].menu);

/** Tela inicial de cada pessoa, pelo papel mais abrangente que ela tem no evento */
export function getHomePath(user: UserWithRoles): string {
  const priority: RestrictedArea[] = ['administracao', 'organizador', 'juiz', 'delegacao', 'monitor'];
  const area = priority.find(candidate => showsInMenu(user, candidate));
  if (area) return AREAS[area].path;
  if (hasRole(user, 'master') && !hasRole(user, 'atleta', 'publico')) return AREAS.master.path;
  return '/athlete-dashboard';
}

/** Papéis que mexem em dados do evento todo: sessão cai por inatividade */
export const hasManagementRole = (user: UserWithRoles): boolean =>
  hasRole(user, 'admin', 'organizador', 'master');
