import type { AuthUser } from '@/types/auth';

export const getDisplayName = (user: AuthUser): string =>
  user.nome_completo || user.user_metadata?.nome_completo || user.email || '';

export const getInitials = (user: AuthUser): string =>
  getDisplayName(user)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || '?';
