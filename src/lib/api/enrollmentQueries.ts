import type { QueryClient } from '@tanstack/react-query';

const ENROLLMENT_QUERIES = [
  'athlete-management',
  'branch-analytics',
  'pending-enrollments',
  'confirmed-enrollments',
  'cancelled-enrollments',
  'athlete-modalities',
  'available-modalities-athlete',
  'event-modalities',
  'modality-enrollments',
  'confirmed-athletes',
  'numbered-athletes',
];

/** Tudo que muda na tela quando um pagamento ou uma inscrição muda */
export const invalidateEnrollments = (queryClient: QueryClient) =>
  Promise.all(ENROLLMENT_QUERIES.map(key => queryClient.invalidateQueries({ queryKey: [key] })));
