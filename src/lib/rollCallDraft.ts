import type { AttendanceStatus } from './api/attendance';

/** Chamada que a pessoa começou e não salvou. Fica no aparelho até salvar ou descartar. */
export interface RollCallDraft {
  id: string;
  /** Valores dos campos da tela, com a hora do aparelho */
  start: string;
  end: string;
  description: string;
  notes: string;
  /** Só o que a pessoa marcou */
  marks: Record<string, AttendanceStatus>;
}

const getKey = (userId: string, target: string) => `chamada-nao-salva:${userId}:${target}`;

export function readDraft(userId: string, target: string): RollCallDraft | null {
  try {
    const saved = localStorage.getItem(getKey(userId, target));
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/** Sem espaço ou em aba anônima devolve falso: a chamada continua funcionando, só não fica guardada */
export function writeDraft(userId: string, target: string, draft: RollCallDraft | null): boolean {
  try {
    if (draft) localStorage.setItem(getKey(userId, target), JSON.stringify(draft));
    else localStorage.removeItem(getKey(userId, target));
    return true;
  } catch (error) {
    console.error('Falha ao guardar a chamada no aparelho', error);
    return false;
  }
}

export function createId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
