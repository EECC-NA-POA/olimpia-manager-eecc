import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PublicBranch } from '@/lib/publicEvents';
import { goBackScreens } from './useBackButton';

const KEY = 'olimpia_public_branch';
const PARAM = 'sede';

const readStored = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

/** Sede escolhida na página pública, lembrada no aparelho. O link com ?sede= vale mais que a lembrança. */
export function useChosenBranch(branches: PublicBranch[]) {
  const [params, setParams] = useSearchParams();
  const [storedId, setStoredId] = useState(readStored);
  const chosenId = params.get(PARAM) ?? storedId;

  const choose = (branchId: string | null) => {
    setStoredId(branchId);
    try {
      if (branchId) localStorage.setItem(KEY, branchId);
      else localStorage.removeItem(KEY);
    } catch { /* navegação privada */ }
    if (params.has(PARAM)) {
      params.delete(PARAM);
      // A janela da sede sai do histórico antes: senão o endereço novo entraria no lugar dela, e não da página
      goBackScreens(0, () => setParams(params, { replace: true }));
    }
  };

  return { branch: branches.find(({ id }) => id === chosenId) ?? null, choose };
}
