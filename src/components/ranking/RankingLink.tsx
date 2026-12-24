import { useQuery } from '@tanstack/react-query';
import { Award, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import type { Score } from '@/lib/api/scores';
import { readGameKeys } from '@/lib/gameKeys';
import { getRankingPath, type RankingLinkState } from './rankingPath';
import { t } from '@/i18n/t';

/** Mostrar a rodada 1 do xadrez já grava a mesa de cada um, e o ponto de quem folga */
const isResult = ({ values }: Score) => {
  const rounds = [...readGameKeys(values).values()];
  return Object.keys(values).length > 0 && (rounds.length === 0 || rounds.some(({ resultado, situacao }) => resultado && situacao?.text !== 'Folga'));
};

/** Da montagem de uma prova para a classificação dela, quando alguém já tem resultado */
export function RankingLink({ modalityId }: { modalityId: number }) {
  const { currentEventId } = useAuth();
  // Só o que a tela de montar já leu: pedir de novo traria todas as notas outra vez, por causa de um link
  const { data: scores } = useQuery<Score[]>({ queryKey: ['scores', currentEventId, modalityId], enabled: false });
  return scores?.some(isResult) && (
    <Link
      to={getRankingPath(modalityId)}
      state={{ isFromApp: true } satisfies RankingLinkState}
      className="-ml-1 inline-flex min-h-[var(--tap-min)] items-center gap-2 rounded-md px-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Award className="h-5 w-5 shrink-0" aria-hidden />
      {t('Ver a classificação')}
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </Link>
  );
}
