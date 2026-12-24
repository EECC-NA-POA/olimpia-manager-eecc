import { RESULT_ART } from '@/components/athlete-dashboard/results/resultArt';
import { ResultStatus } from '@/components/athlete-dashboard/results/ResultStatus';
import { CARD, Section } from '@/components/athlete-dashboard/components/Section';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { useAuth } from '@/contexts/AuthContext';
import { type AthleteResult, type ModalityResults, useAthleteGenders, useAthleteResults } from '@/hooks/useAthleteResults';
import { useDependents } from '@/hooks/useDependents';
import { useIsOnline } from '@/hooks/useIsOnline';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { hasRole } from '@/lib/access/roles';
import { hasLoadFailed } from '@/lib/api/queryStatus';
import { readOwnGames } from '@/lib/ownGames';
import { getTimeField, hasExtraFields, SITUATION_KEY } from '@/lib/scoring';
import { getMainField, getRulesKind } from '@/lib/scoringTemplates';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

const FINISHED = ['encerrado', 'encerrado_oculto'];

const getResultArt = ({ fields, scores }: ModalityResults) => {
  const kind = getRulesKind(fields);
  // Nota de jogo antes de a regra ter o formato: só diz quem ganhou, na lista de valores
  if (!kind || (kind === 'games' && readOwnGames(fields, scores).length === 0)) return undefined;
  // O desenho só tem o resultado e as partes dele: com mais algum campo, como "Faltas", fica a lista, que tem todos
  const main = getMainField(fields) ?? getTimeField(fields);
  if (main && hasExtraFields(fields, main.chave_campo)) return undefined;
  return RESULT_ART[kind];
};

/** O resultado de cada prova, da pessoa e das crianças dela. A colocação não aparece aqui de propósito. */
export default function Scores() {
  const { user, currentEventId } = useAuth();
  const isOnline = useIsOnline();
  const { data: event } = useReadOnlyEvent(user?.id, currentEventId);
  const isFinished = FINISHED.includes(event?.status ?? '');
  const dependents = useDependents(user?.id, currentEventId);
  const people = user && dependents.data && [{ id: user.id, name: t('Você') }, ...dependents.data];
  const ids = people?.map(({ id }) => id);
  const results = useAthleteResults(ids, currentEventId, !isFinished);
  const { data: genders } = useAthleteGenders(ids);

  const query = {
    data: people && results.data && people.flatMap(person => {
      const modalities = (results.data.get(person.id) ?? []).filter(item => getResultArt(item) || item.resultados.length > 0);
      return modalities.length > 0 ? [{ ...person, modalities }] : [];
    }),
    isError: [dependents, results].some(query => query.isError || hasLoadFailed(query)),
    refetch: () => (dependents.data ? results : dependents).refetch(),
  };
  const hasDependents = !!dependents.data?.length;

  return (
    <div className="max-w-5xl">
      <QuerySection query={query} errorMessage={t('Não foi possível carregar as pontuações')}>
        {data => data.length === 0 ? (
          <EmptyState
            title={hasDependents && !hasRole(user, 'atleta') ? t('O resultado das crianças aparece aqui') : t('O seu resultado aparece aqui')}
            description={!isOnline ? t('Você está sem internet. Quando ela voltar, o resultado aparece aqui sozinho.') : t('Assim que o juiz lançar, ele surge nesta tela, sem precisar atualizar. Se já foi lançado e não apareceu, avise a organização.')}
          />
        ) : (
          <div className="space-y-8">
            {data.map(({ id, name, modalities }) => {
              const list = <ResultList key={id} modalities={modalities} isWoman={genders?.get(id)} isFinished={isFinished} />;
              return hasDependents ? <Section key={id} title={name}>{list}</Section> : list;
            })}
          </div>
        )}
      </QuerySection>
    </div>
  );
}

const ResultList = ({ modalities, isWoman, isFinished }: { modalities: ModalityResults[]; isWoman?: boolean; isFinished: boolean }) => (
  <ul className="grid items-start gap-4 sm:grid-cols-2">
    {modalities.map(item => {
      const { modality, fields, resultados } = item;
      const ResultArt = getResultArt(item);
      const list = (
        <ul className="divide-y">
          {resultados.map(result => <PlainResult key={result.id} result={result} isFinished={isFinished} />)}
        </ul>
      );
      return (
        <li key={modality.id} className={cn(CARD, 'p-4 text-base')}>
          <h3 className="mb-4 flex items-center gap-3 text-lg font-semibold leading-snug">
            <ModalityMini modality={modality} fields={fields} />
            <span className="min-w-0 break-words">{getModalityLabel(modality)}</span>
          </h3>
          {/* Regra incompleta pode parar o desenho: o resultado aparece mesmo assim */}
          {ResultArt ? <ErrorBoundary fallback={list}><ResultArt {...item} isWoman={isWoman} isFinished={isFinished} /></ErrorBoundary> : list}
        </li>
      );
    })}
  </ul>
);

/** Modalidade sem desenho próprio */
function PlainResult({ result: { lugar, conferido, valores }, isFinished }: { result: AthleteResult; isFinished: boolean }) {
  const situation = valores.find(({ chave }) => chave === SITUATION_KEY);
  const main = situation ?? valores[0];
  const others = valores.filter(value => value !== main);

  return (
    <li className="space-y-2 break-words py-4 text-muted-foreground first:pt-0 last:pb-0">
      {lugar && <p className="font-semibold text-foreground">{lugar}</p>}
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn('min-w-0 font-display font-bold leading-none text-olimpics-green-deep', situation ? 'text-[1.75rem]' : 'text-[2.75rem]')}>{main.valor}</span>
        {!situation && main.rotulo}
      </p>
      {others.length > 0 && (
        <p>
          {/* A linha quebra entre um e outro, e não entre o número e o "m" */}
          {others.map(({ chave, rotulo, valor }) => <span key={chave} className="mr-4 inline-block">{rotulo}: {valor}</span>)}
        </p>
      )}
      <ResultStatus isConfirmed={conferido} isFinished={isFinished} />
    </li>
  );
}
