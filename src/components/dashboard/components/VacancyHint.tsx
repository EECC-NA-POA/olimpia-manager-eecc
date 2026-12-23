import { getVacancyText, hasVacancy } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';

export function VacancyHint({ modality }: { modality: Parameters<typeof getVacancyText>[0] }) {
  const isOpen = hasVacancy(modality) && modality.status !== 'Em análise';
  return <span className={cn(!isOpen && 'font-medium text-amber-800')}>{getVacancyText(modality)}</span>;
}
