import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CloudOff, EyeOff } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader, PageActions } from '@/components/navigation/PageHeader';
import { useMediaQuery } from '@/hooks/use-mobile';
import { type Entrant, useEntrants } from '@/hooks/useEntrants';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useIsOnline } from '@/hooks/useIsOnline';
import type { PlanItem } from '@/hooks/usePlans';
import { useScores } from '@/hooks/useScoring';
import type { Score } from '@/lib/api/scores';
import { getRanking, listLateSituations } from '@/lib/ranking';
import { cn } from '@/lib/utils';
import { listNamed, Podium } from './Podium';
import { PeopleSection, RankedList } from './RankingRows';
import { SituationNote } from './SituationNote';
import { showHour } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

const REFRESH_MS = 30_000;
/** O celular pode achar que tem internet e não ter: a leitura que não chega até aqui falhou */
const READ_LIMIT_MS = 15_000;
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
  const data = entrants.data && scores.data && { entrants: entrants.data, scores: scores.data };
  // Lê tudo de novo sozinha e guarda a hora: se parar de conseguir, o aviso do alto diz, sem tirar nada do lugar
  const reading = useQuery({
    queryKey: ['ranking-read', eventId, item.modality.id],
    queryFn: async () => {
      await Promise.race([
        Promise.all([entrants, scores].map(({ refetch }) => refetch({ throwOnError: true, cancelRefetch: false }))),
        // A primeira leitura pode demorar: enquanto ela não chega, não há nada velho na tela
        ...(data ? [new Promise((_, reject) => setTimeout(() => reject(new Error(t('A leitura demorou demais'))), READ_LIMIT_MS))] : []),
      ]);
      return Date.now();
    },
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const isOnline = useIsOnline();
  /** Quando o sinal caiu: até ler tudo de novo, o que está na tela é de antes */
  const [lostAt, setLostAt] = useState(0);
  useEffect(() => { if (!isOnline) setLostAt(Date.now()); }, [isOnline]);
  // No computador, ao lado do título: no notebook, essa linha a menos deixa o resultado do pódio aparecer sem rolar
  const isWide = useMediaQuery('(min-width: 1024px)');
  const isLate = !!data && (!isOnline || lostAt > (reading.data ?? 0) || reading.isError || reading.isPaused);
  /** De que hora é o que está na tela. Sem leitura desta tela, vale a que veio de outra. */
  const time = showHour(reading.data ?? scores.dataUpdatedAt);
  const late = isLate ? isOnline ? t`Sem atualizar desde ${time}` : t`Sem internet. Dados das ${time}` : undefined;
  // Sem internet, o alto da tela já diz de que hora são os dados
  const notice = <ReadNotice time={reading.data ? time : undefined} late={isOnline ? late : undefined} />;
  return (
    <div className="mx-auto max-w-xl space-y-3 lg:max-w-none lg:space-y-4">
      <DetailHeader title={getModalityLabel(item.modality)} onBack={onBack} />
      {isWide ? <PageActions>{notice}</PageActions> : <div><p className="font-medium text-gray-700">{t('Classificação')}</p>{notice}</div>}
      <QuerySection query={{ data, isError: !data && (reading.isError || reading.isPaused), refetch: reading.refetch }} errorMessage={t('Não foi possível carregar a classificação')}>
        {shown => <RankingContent item={item} late={late} {...shown} />}
      </QuerySection>
    </div>
  );
}

/** Os dois textos têm o mesmo tamanho: trocar um pelo outro não empurra o resto */
function ReadNotice({ time, late }: { time?: string; late?: string }) {
  const Icon = late ? CloudOff : EyeOff;
  return (
    <p className={cn('flex shrink-0 gap-1.5 text-sm', late ? 'font-medium text-olimpics-orange-strong' : 'text-gray-700')}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {late ? `${late}.` : t`Só a organização vê.${time ? bit` Atualizada às ${time}.` : bit``}`}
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

function RankingContent({ item: { modality, fields }, late, entrants, scores }: Pick<RankingScreenProps, 'item'> & { late?: string; entrants: Entrant[]; scores: Score[] }) {
  const { ranked, groups, doubts, missing, out, situations: found, hasResults } = getRanking({ modality, fields, entrants, scores });
  const situations = late ? listLateSituations(found, late) : found;
  if (!hasResults) return <EmptyState title={t('Nenhum resultado chegou aqui ainda')} description={t('A classificação aparece conforme os juízes lançam. Se eles já lançaram e nada aparece, fale com quem administra o evento.')} />;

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
        <RankedList label={t('Pódio')} ranked={ranked.filter(person => named.includes(person))} people={people} total={ranked.length} isHidden />
      </StillColumn>
      {beside > 0 && (
        <div className="space-y-6">
          <PeopleSection title={t('Conferir com os juízes')} list={doubts} people={people} />
          <RankedList label={t('Colocação')} ranked={others} people={people} total={ranked.length} />
          {groups.map(group => <PeopleSection key={group.title} title={group.title} list={group.people} people={people} />)}
          <PeopleSection title={t('Sem colocação')} list={out} people={people} />
          <PeopleSection title={t('Falta resultado')} list={missing} people={people} />
        </div>
      )}
    </div>
  );
}
