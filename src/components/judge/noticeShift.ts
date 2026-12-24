import { useLayoutEffect } from 'react';
import { DOUBLE_TAP_MS } from '@/hooks/useSingleTap';

let shiftedAt = -Infinity;
const markShift = () => { shiftedAt = performance.now(); };

/** Dentro de um aviso que aparece e some sozinho em cima da lista: as linhas andam, e o dedo já podia estar indo em uma */
export const ShiftMark = () => {
  useLayoutEffect(() => { markShift(); return markShift; }, []);
  return null;
};

/** O toque veio logo depois de a lista andar: cairia na pessoa errada. Pelo teclado não há dedo. */
export const isMisplacedTap = ({ detail, timeStamp }: Pick<MouseEvent, 'detail' | 'timeStamp'>) => detail > 0 && timeStamp - shiftedAt < DOUBLE_TAP_MS;
