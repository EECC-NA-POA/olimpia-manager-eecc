import { getModalityLabel } from '@/hooks/useEventModalities';
import type { Representation } from '@/lib/api/attendance';

export const getRepresentationLabel = ({ modalityName, category }: Representation) =>
  getModalityLabel({ nome: modalityName, categoria: category });

/** Onde fica guardada a chamada nova que ainda não foi salva */
export const getNewDraftTarget = (representationId: string) => `nova-${representationId}`;
