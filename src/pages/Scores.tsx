import { Clock } from 'lucide-react';
import { RESULT_ART } from '@/components/athlete-dashboard/results/resultArt';
import { ResultStatus } from '@/components/athlete-dashboard/results/ResultStatus';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { useAuth } from '@/contexts/AuthContext';
import { type ModalityResults, useAthleteResults } from '@/hooks/useAthleteResults';
import { useDependents } from '@/hooks/useDependents';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { readOwnGames } from '@/lib/ownGames';
import { isConfirmed } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';

const FINISHED = ['encerrado', 'encerrado_oculto'];

const getResultArt = ({ fields, scores }: ModalityResults) => {
  const kind = getRulesKind(fields);
  // Nota de jogo antes de a regra ter o formato: só diz quem ganhou, na lista de valores
  if (!kind || (kind === 'games' && readOwnGames(fields, scores).length === 0)) return undefined;
  return RESULT_ART[kind];
};

/** Nos jogos, cada um tem a sua conferência, e só conta a versão que vale */
function isOfficial({ fields, scores }: ModalityResults) {
  const games = getRulesKind(fields) === 'games' ? readOwnGames(fields, scores) : [];
  return games.length > 0 ? games.every(game => game.isConfirmed) : scores.every(({ values }) => isConfirmed(values));
}

export default function Scores() {
  const { user, currentEventId } = useAuth();
  const { data: event } = useReadOnlyEvent(user?.id, currentEventId);
  const isFinished = FINISHED.includes(event?.status ?? '');
  const dependents = useDependents(user?.id, currentEventId);
  const people = user && dependents.data && [{ id: user.id, name: 'Você' }, ...dependents.data];
  const results = useAthleteResults(people?.map(({ id }) => id), currentEventId, !isFinished);

  const query = {
    data: people && results.data && people.flatMap(person => {
      const modalities = (results.data.get(person.id) ?? []).filter(item => getResultArt(item) || item.resultados.length > 0);
      return modalities.length > 0 ? [{ ...person, modalities }] : [];
    }),
    isError: dependents.isError || results.isError,
    refetch: () => { if (dependents.isError) dependents.refetch(); results.refetch(); },
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 md:px-4 md:py-6">
      <h1 className="text-2xl font-bold text-foreground">{dependents.data?.length ? 'Pontuações' : 'Minhas pontuações'}</h1>

      <QuerySection query={query} errorMessage="Não foi possível carregar as pontuações">
        {data => {
          if (data.length === 0) {
            return (
              <EmptyState
                title="Ainda não há pontuações para mostrar"
                description="Elas aparecem aqui assim que os juízes lançarem os resultados. Não precisa atualizar a página."
              />
            );
          }
          const isProvisional = !isFinished && data.some(({ modalities }) =>
            modalities.some(item => !isOfficial(item))
          );
          return (
            <div className="space-y-6">
              {isProvisional && (
                <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">Ainda não é o resultado final</p>
                    <p>Os juízes ainda vão conferir. O resultado pode mudar até aparecer como “Oficial”.</p>
                  </div>
                </div>
              )}
              {data.map(({ id, name, modalities }) => (
                <section key={id} aria-label={name} className="space-y-3">
                  {!!dependents.data?.length && <h2 className="break-words text-xl font-semibold">{name}</h2>}
                  <div className="grid items-start gap-4 sm:grid-cols-2">
                    {modalities.map(item => <ModalityCard key={item.modality.id} item={item} isFinished={isFinished} />)}
                  </div>
                </section>
              ))}
            </div>
          );
        }}
      </QuerySection>
    </div>
  );
}

function ModalityCard({ item, isFinished }: { item: ModalityResults; isFinished: boolean }) {
  const { modality, fields, resultados } = item;
  const ResultArt = getResultArt(item);
  return (
    <Card className="border-border/50 shadow-sm">
      <CardHeader className="px-4 pb-2 sm:px-6">
        <CardTitle className="flex items-center gap-3 text-lg font-semibold">
          <ModalityMini modality={modality} fields={fields} />
          <span className="min-w-0 break-words">{getModalityLabel(modality)}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y px-4 sm:px-6">
        {ResultArt ? <ResultArt {...item} isFinished={isFinished} /> : resultados.map(({ id, lugar, conferido, valores }) => (
          <div key={id} className="space-y-2 py-3 first:pt-0 last:pb-0">
            {lugar && <p className="text-sm font-semibold text-foreground">{lugar}</p>}
            <dl className="space-y-1">
              {valores.map(({ chave, rotulo, valor }) => (
                <div key={chave} className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                  <dd className="break-words text-lg font-bold text-foreground">{valor}</dd>
                </div>
              ))}
            </dl>
            <ResultStatus isConfirmed={conferido} isFinished={isFinished} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
