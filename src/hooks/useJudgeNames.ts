import { useQuery } from '@tanstack/react-query';
import { fetchUserNames } from '@/lib/api/attendance';

/** Quem são os jurados que deram nota, só para a organização. Quem o banco não deixa ler fica de fora. */
export const useJudgeNames = (ids: string[]) =>
  useQuery({ queryKey: ['judge-names', ...ids], queryFn: () => fetchUserNames(ids), enabled: ids.length > 0 });
