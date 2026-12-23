import { Check } from 'lucide-react';
import { CARD, Section } from '@/components/athlete-dashboard/components/Section';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useAuth } from '@/contexts/AuthContext';
import { type AthleteResult, type ModalityResults, useAthleteResults } from '@/hooks/useAthleteResults';
import { useDependents } from '@/hooks/useDependents';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { hasRole } from '@/lib/access/roles';
import { SITUATION_KEY } from '@/lib/scoring';
import { cn } from '@/lib/utils';

const FINISHED = ['encerrado', 'encerrado_oculto'];

/** O resultado de cada prova, da pessoa e das crianças dela. A colocação não aparece aqui de propósito. */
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
  const hasDependents = !!dependents.data?.length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 md:px-4 md:py-6">
      <h1 className="text-2xl font-bold text-foreground">{hasDependents ? 'Pontuações' : 'Minhas pontuações'}</h1>

      <QuerySection query={query} errorMessage="Não foi possível carregar os resultados">
        {data => data.length === 0 ? (
          <EmptyState
            title={hasDependents && !hasRole(user, 'atleta') ? 'O resultado das crianças aparece aqui' : 'O seu resultado aparece aqui'}
            description="Assim que o juiz lançar, ele surge nesta tela. Não precisa atualizar."
          />
        ) : (
          <div className="space-y-8">
            {data.map(({ id, name, modalities }) => hasDependents
              ? <Section key={id} title={name}><ResultList modalities={modalities} isFinished={isFinished} /></Section>
              : <ResultList key={id} modalities={modalities} isFinished={isFinished} />)}
          </div>
        )}
      </QuerySection>
    </div>
  );
}

const ResultList = ({ modalities, isFinished }: { modalities: ModalityResults[]; isFinished: boolean }) => (
  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {modalities.flatMap(({ nome, resultados }) => resultados.map(result => (
      <ResultCard key={result.id} modalityName={nome} result={result} isFinished={isFinished} />
    )))}
  </ul>
);

interface ResultCardProps {
  modalityName: string;
  result: AthleteResult;
  isFinished: boolean;
}

const ResultCard = ({ modalityName, result: { bateria, conferido, valores }, isFinished }: ResultCardProps) => {
  const situation = valores.find(({ chave }) => chave === SITUATION_KEY);
  const main = situation ?? valores[0];
  const others = valores.filter(value => value !== main).map(({ rotulo, valor }) => `${rotulo}: ${valor}`).join(', ');

  return (
    <li className={cn(CARD, 'break-words p-4 text-base')}>
      <h3 className="font-semibold leading-snug">{modalityName}</h3>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-muted-foreground">
        <span className={cn('min-w-0 font-display font-bold leading-none text-olimpics-green-deep', situation ? 'text-[1.75rem]' : 'text-[2.75rem]')}>
          {main.valor}
        </span>
        {!situation && main.rotulo}
      </p>
      {bateria && <p className="mt-1 text-muted-foreground">{bateria}</p>}
      {others && <p className="mt-1 text-muted-foreground">{others}</p>}
      {conferido ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-green-800"><Check aria-hidden className="h-4 w-4" />Oficial</p>
      ) : !isFinished && (
        <p className="mt-2 text-sm font-semibold text-olimpics-orange-strong">Ainda pode mudar: falta o juiz conferir</p>
      )}
    </li>
  );
};
