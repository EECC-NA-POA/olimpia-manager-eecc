import { CheckCheck, Clock, Trophy } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { type ModalityResults, useAthleteResults } from '@/hooks/useAthleteResults';
import { useDependents } from '@/hooks/useDependents';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';

const FINISHED = ['encerrado', 'encerrado_oculto'];

export default function Scores() {
  const { user, currentEventId } = useAuth();
  const { data: event } = useReadOnlyEvent(user?.id, currentEventId);
  const isFinished = FINISHED.includes(event?.status ?? '');
  const dependents = useDependents(user?.id, currentEventId);
  const people = user && dependents.data && [{ id: user.id, name: 'Você' }, ...dependents.data];
  const results = useAthleteResults(people?.map(({ id }) => id), currentEventId, !isFinished);

  const query = {
    data: people && results.data && people.flatMap(person => {
      const modalities = results.data.get(person.id) ?? [];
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
            modalities.some(({ resultados }) => resultados.some(({ conferido }) => !conferido))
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
                    {modalities.map(modality => <ModalityCard key={modality.modalidadeId} modality={modality} isFinished={isFinished} />)}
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

const ModalityCard = ({ modality: { nome, resultados }, isFinished }: { modality: ModalityResults; isFinished: boolean }) => (
  <Card className="border-border/50 shadow-sm">
    <CardHeader className="px-4 pb-2 sm:px-6">
      <CardTitle className="flex items-center gap-2 text-lg font-semibold">
        <Trophy className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 break-words">{nome}</span>
      </CardTitle>
    </CardHeader>
    <CardContent className="divide-y px-4 sm:px-6">
      {resultados.map(({ id, bateria, conferido, valores }) => (
        <div key={id} className="space-y-2 py-3 first:pt-0 last:pb-0">
          {bateria && <p className="text-sm font-semibold text-foreground">{bateria}</p>}
          <dl className="space-y-1">
            {valores.map(({ chave, rotulo, valor }) => (
              <div key={chave} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="break-words text-lg font-bold text-foreground">{valor}</dd>
              </div>
            ))}
          </dl>
          {conferido ? (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800">
              <CheckCheck className="h-4 w-4 shrink-0" />
              Oficial
            </p>
          ) : !isFinished && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
              <Clock className="h-4 w-4 shrink-0" />
              Falta conferir, pode mudar
            </p>
          )}
        </div>
      ))}
    </CardContent>
  </Card>
);
