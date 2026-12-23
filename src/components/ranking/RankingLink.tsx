import { ChevronRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getRankingPath, type PlanLinkState } from '@/components/plan/planLinks';
import { useAuth } from '@/contexts/AuthContext';
import { useScores } from '@/hooks/useScoring';

/** Da prova para a classificação dela, quando alguém já tem resultado */
export function RankingLink({ modalityId }: { modalityId: number }) {
  const { currentEventId } = useAuth();
  const { data: scores } = useScores(currentEventId!, modalityId);
  return !!scores?.length && (
    <Link
      to={getRankingPath(modalityId)}
      state={{ fromList: true } satisfies PlanLinkState}
      className="-ml-1 inline-flex min-h-[var(--tap-min)] items-center gap-2 rounded-md px-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Trophy className="h-5 w-5 shrink-0" aria-hidden />
      Ver a classificação
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </Link>
  );
}
