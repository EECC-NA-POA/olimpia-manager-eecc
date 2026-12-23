import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ChosenBranch, PublicBranch } from '@/lib/publicEvents';
import { goBackScreens } from './useBackButton';

const KEY = 'olimpia_public_branch';
const PARAM = 'sede';

const readStored = (): ChosenBranch | null => {
  try {
    const stored = localStorage.getItem(KEY);
    if (!stored) return null;
    // Visita antiga guardou só o id
    return stored.startsWith('{') ? JSON.parse(stored) : { id: stored };
  } catch {
    return null;
  }
};

const store = (branch: ChosenBranch | null) => {
  try {
    if (branch) localStorage.setItem(KEY, JSON.stringify(branch));
    else localStorage.removeItem(KEY);
  } catch { /* navegação privada */ }
};

/**
 * Sede escolhida na página pública, lembrada no aparelho. O link com ?sede= vale mais que a lembrança.
 * Antes de a lista de sedes chegar, ou se ela falhar, vale o que está guardado: a página já abre certa.
 */
export function useChosenBranch(branches: PublicBranch[] | undefined) {
  const [params, setParams] = useSearchParams();
  const [stored, setStored] = useState(readStored);
  const linkedId = params.get(PARAM);
  const remembered = linkedId && linkedId !== stored?.id ? { id: linkedId } : stored;
  const hasList = !!branches?.length;
  const branch: ChosenBranch | null = hasList ? branches.find(({ id }) => id === remembered?.id) ?? null : remembered;

  /** `next`: o que muda de tela ou de lugar depois da escolha */
  const choose = (chosen: PublicBranch | null, next?: () => void) => {
    setStored(chosen);
    store(chosen);
    // A janela da sede sai do histórico antes: senão o endereço novo entraria no lugar dela, e a volta desfaria o `next`
    goBackScreens(0, () => {
      if (linkedId) {
        params.delete(PARAM);
        setParams(params, { replace: true });
      }
      next?.();
    });
  };

  // Para a próxima visita abrir com o nome, e com o nome novo se a sede mudou de nome
  useEffect(() => {
    if (branch?.nome && branch.id === stored?.id && branch.nome !== stored.nome) store(branch);
  }, [branch, stored]);

  return {
    branch,
    /** A sede do link, ou da última visita, não existe mais */
    isGone: hasList && !!remembered && !branch,
    choose,
  };
}
