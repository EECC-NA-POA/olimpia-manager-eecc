import { useMemo } from 'react';
import { EyeOff } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { useAutoRefresh } from '@/hooks/useAutoRefresh';
import { type Entrant, useEntrants } from '@/hooks/useEntrants';
import { getModalityLabel } from '@/hooks/useEventModalities';
import type { PlanItem } from '@/hooks/usePlans';
import { useScores } from '@/hooks/useScoring';
import type { Score } from '@/lib/api/scores';
import { getRanking } from '@/lib/ranking';
import { cn } from '@/lib/utils';
import { listNamed, Podium } from './Podium';
import { PeopleSection, RankedList } from './RankingRows';
import { SituationNote } from './SituationNote';

interface RankingScreenProps {
  eventId: string;
  item: PlanItem;
  onBack: () => void;
}

/** Quem ganhou uma prova: a organização confere antes de premiar */
export function RankingScreen({ eventId, item, onBack }: RankingScreenProps) {
  const { refetchInterval } = useAutoRefresh();
  const entrants = useEntrants(eventId, item.modality, refetchInterval);
  const scores = useScores(eventId, item.modality.id, refetchInterval);
  const query = {
    data: entrants.data && scores.data && { entrants: entrants.data, scores: scores.data },
    isError: entrants.isError || scores.isError,
    refetch: () => [entrants, scores].forEach(({ isError, refetch }) => { if (isError) refetch(); }),
  };
  return (
    <div className="mx-auto max-w-xl space-y-4 lg:max-w-none">
      <div>
        <DetailHeader title={getModalityLabel(item.modality)} onBack={onBack} />
        <p className="font-medium text-gray-700">Classificação</p>
        <p className="mt-1 flex gap-1.5 text-sm text-gray-700">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Só a organização vê. Os atletas ficam sabendo na premiação.
        </p>
      </div>
      <QuerySection query={query} errorMessage="Não foi possível carregar a classificação">
        {data => <RankingContent item={item} {...data} />}
      </QuerySection>
    </div>
  );
}

/** "Porto Alegre - Centro", "Revezamento A": o traço não começa linha, e a letra do fim não fica sozinha em uma */
const holdTogether = (text: string) => text.replace(/ (?=- |\S$)/g, '\u00a0');

function RankingContent({ item: { modality, fields }, entrants, scores }: Pick<RankingScreenProps, 'item'> & { entrants: Entrant[]; scores: Score[] }) {
  const ranking = useMemo(() => getRanking({ modality, fields, entrants, scores }), [modality, fields, entrants, scores]);
  if (!ranking.hasResults) return <EmptyState title="Nenhum resultado lançado ainda" description="A classificação aparece aqui conforme os juízes lançam." />;

  const { ranked, groups, doubts, missing, out, situations } = ranking;
  const people = new Map(entrants.map(entrant => [entrant.id, { ...entrant, name: holdTogether(entrant.name), branchName: holdTogether(entrant.branchName) }]));
  const named = listNamed(ranked);
  const hasPodium = ranked.some(({ place }) => place <= 3);
  return (
    <div className={cn('space-y-5', hasPodium && 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0')}>
      <div className="space-y-4 lg:sticky lg:top-[calc(var(--shell-top)+16px)]">
        <SituationNote situations={situations} />
        {hasPodium && <Podium ranked={ranked} people={people} situation={situations[0].kind} />}
        <RankedList label="Pódio" ranked={named} people={people} total={ranked.length} isHidden />
      </div>
      <div className="space-y-6">
        <RankedList label="Colocação" ranked={ranked.filter(person => !named.includes(person))} people={people} total={ranked.length} />
        {groups.map(group => <PeopleSection key={group.title} title={group.title} list={group.people} people={people} />)}
        <PeopleSection title="Conferir com os juízes" list={doubts} people={people} />
        <PeopleSection title="Falta resultado" list={missing} people={people} />
        <PeopleSection title="Sem colocação" list={out} people={people} />
      </div>
    </div>
  );
}
