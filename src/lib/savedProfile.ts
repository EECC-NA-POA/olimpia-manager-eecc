import type { UserProfile } from '@/services/authService';

const PREFIX = 'perfil-guardado:';
const getKey = (userId: string, eventId: string | null) => `${PREFIX}${userId}:${eventId ?? ''}`;

/** Apaga os perfis guardados neste aparelho, menos os da conta em uso */
export function clearSavedProfiles(exceptUserId?: string) {
  Object.keys(localStorage)
    .filter(key => key.startsWith(PREFIX) && !(exceptUserId && key.startsWith(PREFIX + exceptUserId)))
    .forEach(key => localStorage.removeItem(key));
}

/** O nome, a sede e os papéis da pessoa no evento: sem internet, é o que diz que telas ela abre. Quem aceita gravação é sempre o servidor. */
export function saveProfile(userId: string, eventId: string | null, { telefone: _phone, ...profile }: UserProfile) {
  try {
    clearSavedProfiles(userId);
    localStorage.setItem(getKey(userId, eventId), JSON.stringify(profile));
  } catch (error) {
    console.error('Sem espaço para guardar o perfil:', error);
  }
}

export function readSavedProfile(userId: string, eventId: string | null): UserProfile | null {
  try {
    return JSON.parse(localStorage.getItem(getKey(userId, eventId)) ?? 'null');
  } catch {
    return null;
  }
}
