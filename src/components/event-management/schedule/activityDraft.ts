import type { ActivityForm } from './activityForm';

/**
 * Atividade que a pessoa começou e não salvou: o voltar do celular fecha o formulário sem
 * perguntar. Vale só nesta aba e some ao salvar ou ao sair sem salvar.
 */
const getKey = (target: string) => `atividade-nao-salva:${target}`;

export function readActivityDraft(target: string): ActivityForm | null {
  try {
    return JSON.parse(sessionStorage.getItem(getKey(target)) ?? 'null');
  } catch {
    return null;
  }
}

export function writeActivityDraft(target: string, form: ActivityForm | null) {
  try {
    if (form) sessionStorage.setItem(getKey(target), JSON.stringify(form));
    else sessionStorage.removeItem(getKey(target));
  } catch { /* navegação privada */ }
}
