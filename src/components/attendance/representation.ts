import { getModalityLabel } from '@/hooks/useEventModalities';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { readDraft } from '@/lib/rollCallDraft';

export const getRepresentationLabel = ({ modalityName, category }: Representation) =>
  getModalityLabel({ nome: modalityName, categoria: category });

export const hasManyBranches = (mine: Representation[]) => new Set(mine.map(({ branchId }) => branchId)).size > 1;

/** Onde fica guardada a chamada nova que ainda não foi salva */
export const getNewDraftTarget = (representationId: string) => `nova-${representationId}`;

/**
 * A internet pode cair depois de a chamada nova ser criada e antes de as presenças serem gravadas.
 * Aberta pela lista, ela continua no rascunho de chamada nova, com o que a pessoa já marcou.
 */
export const getDraftTarget = (userId: string, { id, representation }: RollCall) => {
  const newDraftTarget = getNewDraftTarget(representation.id);
  return readDraft(userId, newDraftTarget)?.id === id ? newDraftTarget : id;
};
