import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Loader2, Printer, Shuffle } from 'lucide-react';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList, NumberChoice } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSaveHeatPlan } from '@/hooks/useHeats';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { HeatModality } from '@/lib/api/heatPlan';
import type { Team } from '@/lib/api/teams';
import {
  canMove, fillHeats, getHeatNumbers, getHeatRunners, getRunners, getUnplaced, type HeatPlan, isDone, keepUnknown, movePlace, type Place, placeFinalists,
  readHeatPlan, type Runner, toPlaces,
} from '@/lib/heats';
import { FINAL_HEAT, getHeatLabel, getHeatSettings } from '@/lib/scoring';
import { matchesSearch } from '@/lib/text';
import { FinalPicker } from './FinalPicker';
import { countHeats, countPeople, describePlace, getHeatTitle, type HeatPerson } from './heatText';
import { HeatSheets } from './HeatSheets';
import { PlaceDialog } from './PlaceDialog';
import { RunnerList } from './RunnerList';

const SEARCH_FROM = 8;

interface HeatPlannerProps {
  eventId: string;
  heat: HeatModality;
  name: string;
  /** Pessoas confirmadas, ou equipes */
  ids: string[];
  pendingCount: number;
  /** Preenchido nas provas de equipe */
  teams: Team[] | null;
  onBack: () => void;
}

export function HeatPlanner(props: HeatPlannerProps) {
  const { heat, ids, teams, name, onBack } = props;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="space-y-1">
        <Button variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Todas as provas
        </Button>
        <h2 className="break-words text-xl font-bold">{name}</h2>
      </div>
      {ids.length === 0 ? (
        <EmptyState
          title={teams ? 'Nenhuma equipe nesta prova' : 'Ninguém confirmado nesta prova'}
          description={teams ? 'Monte as equipes antes, na seção Equipes.' : 'Confirme as inscrições antes, na seção Inscrições.'}
        />
      ) : teams ? (
        <Planner {...props} people={teams.filter(team => team.modalityId === heat.modalityId).map(toTeamPerson)} />
      ) : (
        <AthletePlanner {...props} />
      )}
    </div>
  );
}

const toTeamPerson = ({ id, name, members }: Team): HeatPerson => ({ id: String(id), name, detail: members.map(member => member.name).join(', ') });

function AthletePlanner(props: HeatPlannerProps) {
  const athletes = useNumberedAthletes(props.eventId, props.heat.modalityId);
  return (
    <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
      {data => <Planner {...props} people={data.map(({ id, name, number, branchName, branchId }) => ({ id, name, number, detail: branchName, branchId }))} />}
    </QuerySection>
  );
}

type Question = { type: 'move'; runner: Runner | null; person: HeatPerson } | { type: 'size' | 'redraw' | 'final' } | null;

function Planner({ heat, name, ids, pendingCount, teams, people }: HeatPlannerProps & { people: HeatPerson[] }) {
  const isTeam = teams !== null;
  const settings = getHeatSettings(heat.fields);
  const usesLanes = settings.lanes > 0;
  const saved = readHeatPlan(heat.fields);
  /** O sorteio, até a pessoa salvar. Depois disso, cada mudança grava na hora. */
  const [draft, setDraft] = useState<HeatPlan | null>(null);
  const [firstSize, setFirstSize] = useState(settings.lanes || 10);
  const [chosenHeat, setChosenHeat] = useState<number | null>(null);
  const [question, setQuestion] = useState<Question>(null);
  const [search, setSearch] = useState('');
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  const save = useSaveHeatPlan();

  const plan = saved ?? draft;
  const size = plan?.size || firstSize;
  const byId = new Map(people.map(person => [person.id, person]));
  const runners = getRunners(plan, heat.scores.filter(({ teamId }) => (teamId !== null) === isTeam), ids);
  const missing = getUnplaced(people.filter(({ id }) => ids.includes(id)), runners);
  const numbers = getHeatNumbers(runners);
  const hasFinal = runners.some(runner => runner.heat === FINAL_HEAT);
  const heats = [...numbers, ...(saved && (hasFinal || (settings.allowsFinal && numbers.length > 1)) ? [FINAL_HEAT] : [])];
  const shownHeat = chosenHeat !== null && heats.includes(chosenHeat) ? chosenHeat
    : numbers.find(number => getHeatRunners(runners, number).some(runner => !isDone(runner))) ?? heats[0];
  const shown = getHeatRunners(runners, shownHeat);
  const getName = (id: string) => byId.get(id)?.name ?? 'Nome não carregado';

  const change = (places: Place[], successText: string, newSize = size) => {
    const next = { size: newSize, places: keepUnknown(places, plan, ids), isDraft: false };
    const close = () => setQuestion(null);
    if (saved) save.mutate({ modelId: heat.modelId, shown: saved, next, successText }, { onSuccess: close });
    else { setDraft(next); close(); }
  };

  const fill = () => {
    const placed = fillHeats({ runners, people: missing, size, usesLanes });
    change([...toPlaces(runners), ...placed], placed.length > 3
      ? `${countPeople(placed.length, isTeam)} com lugar`
      : placed.map(place => `${getName(place.id)}: ${describePlace(place)}`).join('. '));
    setChosenHeat(plan ? Math.max(...placed.map(place => place.heat)) : 1);
  };

  const move = (person: HeatPerson, to: Omit<Place, 'id'>) => {
    const other = shownLane(runners, to);
    change(movePlace(toPlaces(runners), person.id, to), other
      ? `${person.name} e ${getName(other.id)} trocaram de lugar`
      : `${person.name}: ${describePlace(to)}`);
    setChosenHeat(to.heat);
  };

  const resize = (newSize: number) => {
    const isOut = ({ lane, score }: Runner) => usesLanes && !score && (lane ?? 0) > newSize;
    change(toPlaces(runners.filter(runner => !isOut(runner))), `Agora são ${newSize} ${usesLanes ? 'raias' : 'por bateria'}`, newSize);
  };

  const pending = pendingCount > 0 && (
    <p className="text-sm">{pendingCount === 1 ? '1 inscrição ainda espera' : `${pendingCount} inscrições ainda esperam`} confirmação, na seção Inscrições.</p>
  );

  if (numbers.length === 0) {
    const heatCount = Math.ceil(missing.length / firstSize);
    return (
      <div className="space-y-5">
        <div>
          <p className="text-lg">{countPeople(missing.length, isTeam)} {isTeam ? 'nesta prova.' : missing.length === 1 ? 'confirmada.' : 'confirmadas.'}</p>
          {pending}
        </div>
        <div className="space-y-3">
          <p className="text-lg font-semibold">{usesLanes ? 'Quantas raias dá para usar?' : `Quantas ${isTeam ? 'equipes' : 'pessoas'} em cada bateria?`}</p>
          <NumberChoice
            label={usesLanes ? 'Raias' : 'Em cada bateria'}
            numbers={usesLanes ? [2, 3, 4, 5, 6, 7, 8, 9, 10] : [4, 5, 6, 8, 10, 12, 15, 20, 30]}
            value={firstSize}
            onPick={setFirstSize}
          />
        </div>
        <Button size="lg" className="h-auto min-h-14 w-full whitespace-normal py-2 text-base" onClick={fill}>
          <Shuffle className="mr-2 h-5 w-5 shrink-0" />
          Sortear em {countHeats(heatCount)}
        </Button>
      </div>
    );
  }

  const found = search.trim() ? people.filter(person => matchesSearch(person.name, search) || person.number === search.trim()) : [];
  const alone = shown.length === 1 && numbers.length > 1 && shownHeat !== FINAL_HEAT && !isDone(shown[0]);

  return (
    <div className="space-y-4">
      {pending}
      {missing.length > 0 && (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p><strong>{countPeople(missing.length, isTeam)} sem bateria:</strong> {missing.slice(0, 5).map(person => person.name).join(', ')}{missing.length > 5 && ` e mais ${missing.length - 5}`}.</p>
          <Button className="w-full" disabled={save.isPending} onClick={fill}>
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Colocar quem falta
          </Button>
        </div>
      )}

      {people.length > SEARCH_FROM && <SearchInput label="Achar uma pessoa" value={search} onChange={setSearch} />}
      {search.trim() ? (
        found.length === 0 ? <p className="py-6 text-center text-muted-foreground">Ninguém encontrado com este nome ou número.</p> : (
          <ChoiceList
            label="Pessoas encontradas"
            value={null}
            choices={found.map((person): Choice<string> => ({ value: person.id, label: person.name, hint: describeRunner(runners, person.id) }))}
            onPick={id => {
              setChosenHeat(runners.find(runner => runner.id === id)?.heat ?? null);
              setSearch('');
            }}
          />
        )
      ) : (
        <>
          <div role="group" aria-label="Bateria" className="flex flex-wrap gap-2">
            {heats.map(number => (
              <Button key={number} variant={number === shownHeat ? 'default' : 'outline'} aria-pressed={number === shownHeat} onClick={() => setChosenHeat(number)}>
                {getHeatLabel(number)}
              </Button>
            ))}
          </div>

          {shownHeat === FINAL_HEAT && !hasFinal ? (
            <div className="space-y-3 rounded-xl border bg-card p-4">
              <p>Depois das baterias, escolha quem corre a final. O sistema já marca os melhores.</p>
              <Button size="lg" className="w-full text-base" onClick={() => setQuestion({ type: 'final' })}>Escolher quem faz a final</Button>
            </div>
          ) : (
            <section aria-label={getHeatTitle(shownHeat, numbers.length)} className="space-y-3">
              <div>
                <h3 className="text-lg font-bold">{getHeatTitle(shownHeat, numbers.length)}</h3>
                <p className="text-sm text-gray-700">
                  {countPeople(shown.length, isTeam)}.
                  {shown.some(canMove) && ' Toque em um nome para mudar de lugar.'}
                </p>
              </div>
              {alone && (
                <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  Só {countPeople(1, isTeam)} nesta bateria. Dá para trazer mais alguém para cá.
                </p>
              )}
              <RunnerList
                fields={heat.fields}
                runners={shown}
                lanes={usesLanes ? size : 0}
                byId={byId}
                onPick={runner => setQuestion({ type: 'move', runner, person: byId.get(runner.id) ?? { id: runner.id, name: getName(runner.id), detail: '' } })}
              />
              {shownHeat === FINAL_HEAT && !shown.some(isDone) && (
                <Button variant="outline" className="w-full" onClick={() => setQuestion({ type: 'final' })}>Mudar quem faz a final</Button>
              )}
            </section>
          )}
        </>
      )}

      <div className="grid gap-2">
        <Button variant="outline" onClick={() => setPrintedAt(new Date())}>
          <Printer className="mr-2 h-4 w-4" />
          Imprimir as folhas
        </Button>
        <Button variant="ghost" onClick={() => setQuestion({ type: 'size' })}>{size} {usesLanes ? 'raias' : 'por bateria'}: mudar</Button>
        {!runners.some(isDone) && (
          <Button variant="ghost" onClick={() => saved ? setQuestion({ type: 'redraw' }) : redraw()}>Sortear tudo de novo</Button>
        )}
      </div>

      {!saved && draft && (
        <ActionBar>
          <Button
            size="lg"
            className="h-auto min-h-14 w-full whitespace-normal py-2 text-base"
            disabled={save.isPending}
            onClick={() => save.mutate({ modelId: heat.modelId, shown: null, next: draft, successText: 'Baterias salvas. Os atletas já veem o lugar deles.' })}
          >
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar {countHeats(numbers.length)} e mostrar aos atletas
          </Button>
        </ActionBar>
      )}

      {printedAt && (
        <HeatSheets
          key={printedAt.getTime()}
          title={name}
          printedAt={printedAt}
          runners={runners}
          lanes={usesLanes ? size : 0}
          byId={byId}
          isTeam={isTeam}
        />
      )}
      {question?.type === 'move' && (
        <PlaceDialog
          person={question.person}
          from={question.runner}
          runners={runners}
          size={size}
          usesLanes={usesLanes}
          getName={getName}
          isSaving={save.isPending}
          onPick={to => move(question.person, to)}
          onClose={() => setQuestion(null)}
        />
      )}
      {question?.type === 'final' && (
        <FinalPicker
          name={name}
          fields={heat.fields}
          runners={runners}
          size={size}
          usesLanes={usesLanes}
          byId={byId}
          isSaving={save.isPending}
          onPick={finalists => change(
            [...toPlaces(runners.filter(runner => runner.heat !== FINAL_HEAT)), ...placeFinalists(finalists, size, usesLanes)],
            'Final montada. Quem está nela já vê no Início.',
          )}
          onClose={() => setQuestion(null)}
        />
      )}
      {question?.type === 'size' && (
        <Dialog open onOpenChange={open => { if (!open) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{usesLanes ? 'Quantas raias dá para usar?' : 'Quantos em cada bateria?'}</DialogTitle>
              <DialogDescription>
                {usesLanes ? 'Quem está em uma raia que não vai ser usada fica sem bateria, e você coloca em outra.' : 'Vale para quem entrar daqui para frente.'}
              </DialogDescription>
            </DialogHeader>
            <NumberChoice label="Quantidade" numbers={usesLanes ? [2, 3, 4, 5, 6, 7, 8, 9, 10] : [4, 5, 6, 8, 10, 12, 15, 20, 30]} value={size} onPick={resize} />
          </DialogContent>
        </Dialog>
      )}
      {question?.type === 'redraw' && (
        <ConfirmDialog
          title="Sortear tudo de novo?"
          description="Os atletas já estão vendo as baterias. Todo mundo vai mudar de lugar, e as folhas impressas deixam de valer."
          confirmLabel="Sortear de novo"
          destructive
          isSaving={save.isPending}
          onConfirm={redraw}
          onClose={() => setQuestion(null)}
        />
      )}
    </div>
  );

  function redraw() {
    const everyone = people.filter(({ id }) => ids.includes(id));
    change(fillHeats({ runners: [], people: everyone, size, usesLanes }), 'Baterias sorteadas de novo');
    setChosenHeat(1);
  }
}

const shownLane = (runners: Runner[], { heat, lane }: Omit<Place, 'id'>) =>
  lane === null ? undefined : runners.find(runner => runner.heat === heat && runner.lane === lane);

const describeRunner = (runners: Runner[], id: string) => {
  const places = runners.filter(runner => runner.id === id);
  return places.length === 0 ? 'Sem bateria' : getSentence(places.map(describePlace).join(' e '));
};

const getSentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
