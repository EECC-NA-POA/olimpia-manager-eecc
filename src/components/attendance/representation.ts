import { getModalityLabel } from '@/hooks/useEventModalities';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { readDraft } from '@/lib/rollCallDraft';

export const getRepresentationLabel = ({ modalityName, category }: Representation) =>
  getModalityLabel({ nome: modalityName, categoria: category });

export const hasManyBranches = (mine: Representation[]) => new Set(mine.map(({ branchId }) => branchId)).size > 1;

/** Onde fica guardada a chamada nova que ainda não foi salva */
export const getNewDraftTarget = (representationId: string) => `nova-${representationId}`;

/**
 * Rascunho de antes da fila de envio: a chamada nova podia já estar no sistema, sem as presenças.
 * Aberta pela lista, ela continua nele, com o que a pessoa já tinha marcado.
 */
export const getDraftTarget = (userId: string, { id, representation }: RollCall) => {
  const newDraftTarget = getNewDraftTarget(representation.id);
  return readDraft(userId, newDraftTarget)?.id === id ? newDraftTarget : id;
};
