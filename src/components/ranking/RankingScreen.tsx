import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CloudOff, EyeOff } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader, PageActions } from '@/components/navigation/PageHeader';
import { useMediaQuery } from '@/hooks/use-mobile';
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

const REFRESH_MS = 30_000;
/** Com até esta gente ao lado do pódio, ele fica com a parte maior da tela */
const FEW = 4;

interface RankingScreenProps {
  eventId: string;
  item: PlanItem;
  onBack: () => void;
}

/** Quem ganhou uma prova: a organização confere antes de premiar */
export function RankingScreen({ eventId, item, onBack }: RankingScreenProps) {
  const entrants = useEntrants(eventId, item.modality);
  const scores = useScores(eventId, item.modality.id);
  // Lê tudo de novo sozinha e guarda a hora: se parar de conseguir, o aviso do alto diz, sem tirar nada do lugar
  const reading = useQuery({
    queryKey: ['ranking-read', eventId, item.modality.id],
    queryFn: async () => {
      await Promise.all([entrants, scores].map(({ refetch }) => refetch({ throwOnError: true, cancelRefetch: false })));
      return Date.now();
    },
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const data = entrants.data && scores.data && { entrants: entrants.data, scores: scores.data };
  // No computador, ao lado do título: no notebook, essa linha a menos deixa o resultado do pódio aparecer sem rolar
  const isWide = useMediaQuery('(min-width: 1024px)');
  const notice = <ReadNotice readAt={reading.data} isLate={!!data && (reading.isError || reading.isPaused)} />;
  return (
    <div className="mx-auto max-w-xl space-y-3 lg:max-w-none lg:space-y-4">
      <DetailHeader title={getModalityLabel(item.modality)} onBack={onBack} />
      {isWide ? <PageActions>{notice}</PageActions> : <div><p className="font-medium text-gray-700">Classificação</p>{notice}</div>}
      <QuerySection query={{ data, isError: !data && (reading.isError || reading.isPaused), refetch: reading.refetch }} errorMessage="Não foi possível carregar a classificação">
        {shown => <RankingContent item={item} {...shown} />}
      </QuerySection>
    </div>
  );
}

/** Os dois textos têm o mesmo tamanho: trocar um pelo outro não empurra o resto */
function ReadNotice({ readAt, isLate }: { readAt?: number; isLate: boolean }) {
  const time = readAt && format(readAt, 'HH:mm');
  const Icon = isLate ? CloudOff : EyeOff;
  return (
    <p className={cn('flex shrink-0 gap-1.5 text-sm', isLate ? 'font-medium text-olimpics-orange-strong' : 'text-gray-700')}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {isLate ? `${time ? `Sem atualizar desde ${time}` : 'Não deu para atualizar'}: pode ter mudado.` : `Só a organização vê.${time ? ` Atualizada às ${time}.` : ''}`}
    </p>
  );
}

/** Fica parada ao lado da lista. Mais alta que a janela, prende pelo pé: a placa dos resultados não some. */
function StillColumn({ children }: { children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { current } = column;
    const observer = new ResizeObserver(() => current!.style.setProperty('--height', `${current!.offsetHeight}px`));
    observer.observe(current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={column} className="space-y-4 lg:sticky lg:top-[min(var(--shell-top)+16px,100vh-var(--height,0px)-16px)]">{children}</div>;
}

/** "Porto Alegre - Centro", "Revezamento A": o traço não começa linha, e a letra do fim não fica sozinha em uma */
const holdTogether = (text: string) => text.replace(/ (?=- |\S$)/g, '\u00a0');

function RankingContent({ item: { modality, fields }, entrants, scores }: Pick<RankingScreenProps, 'item'> & { entrants: Entrant[]; scores: Score[] }) {
  const { ranked, groups, doubts, missing, out, situations, hasResults } = getRanking({ modality, fields, entrants, scores });
  if (!hasResults) return <EmptyState title="Nenhum resultado chegou aqui ainda" description="A classificação aparece conforme os juízes lançam. Se eles já lançaram e nada aparece, fale com quem administra o evento." />;

  const people = new Map(entrants.map(entrant => [entrant.id, { ...entrant, name: holdTogether(entrant.name), branchName: holdTogether(entrant.branchName) }]));
  const named = listNamed(ranked);
  const others = ranked.filter(person => !named.includes(person));
  const hasPodium = ranked.some(({ place }) => place <= 3);
  const beside = [others, doubts, out, missing, ...groups.map(group => group.people)].flat().length;
  return (
    <div className={hasPodium && beside > 0
      ? cn('space-y-5 lg:grid lg:items-start lg:gap-8 lg:space-y-0', beside > FEW ? 'lg:grid-cols-2' : 'lg:grid-cols-[3fr_2fr]')
      : 'mx-auto max-w-3xl space-y-5'}
    >
      <StillColumn>
        <SituationNote situations={situations} />
        {hasPodium && <Podium ranked={ranked} people={people} situation={situations[0].kind} />}
        <RankedList label="Pódio" ranked={ranked.filter(person => named.includes(person))} people={people} total={ranked.length} isHidden />
      </StillColumn>
      {beside > 0 && (
        <div className="space-y-6">
          <PeopleSection title="Conferir com os juízes" list={doubts} people={people} />
          <RankedList label="Colocação" ranked={others} people={people} total={ranked.length} />
          {groups.map(group => <PeopleSection key={group.title} title={group.title} list={group.people} people={people} />)}
          <PeopleSection title="Sem colocação" list={out} people={people} />
          <PeopleSection title="Falta resultado" list={missing} people={people} />
        </div>
      )}
    </div>
  );
}
