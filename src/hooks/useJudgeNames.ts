import { useQuery } from '@tanstack/react-query';
import { fetchPeople } from '@/lib/api/attendance';

/** Quem são os jurados que deram nota, só para a organização. Quem o banco não deixa ler fica de fora. */
export const useJudgeNames = (ids: string[]) =>
  useQuery({ queryKey: ['judge-names', ...ids], queryFn: () => fetchPeople(ids), enabled: ids.length > 0 });
