import { Trophy } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteResults } from '@/hooks/useAthleteResults';

export default function Scores() {
  const { user, currentEventId } = useAuth();
  const { data: modalities = [], isLoading, isLoadingError, refetch } = useAthleteResults(user?.id, currentEventId);

  if (isLoading) return <LoadingState />;
  if (isLoadingError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar as suas pontuações" />;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 md:px-4 md:py-6">
      <h1 className="text-2xl font-bold text-foreground">Minhas pontuações</h1>

      {modalities.length === 0 && (
        <EmptyState
          title="Ainda não há pontuações para mostrar"
          description="Elas aparecem aqui depois que os juízes lançarem os seus resultados."
        />
      )}

      <div className="grid items-start gap-4 sm:grid-cols-2">
        {modalities.map(({ modalidadeId, nome, resultados }) => (
          <Card key={modalidadeId} className="border-border/50 shadow-sm">
            <CardHeader className="px-4 pb-2 sm:px-6">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Trophy className="h-5 w-5 shrink-0 text-primary" />
                {nome}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y px-4 sm:px-6">
              {resultados.map(({ id, bateria, valores }) => (
                <div key={id} className="py-3 first:pt-0 last:pb-0">
                  {bateria && <h2 className="mb-1 text-sm font-semibold text-foreground">{bateria}</h2>}
                  <dl className="space-y-1">
                    {valores.map(({ rotulo, valor }) => (
                      <div key={rotulo} className="flex items-baseline justify-between gap-4">
                        <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                        <dd className="text-lg font-bold text-foreground">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
