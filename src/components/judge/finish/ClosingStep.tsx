import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList, ToggleList } from '@/components/ui/choice-list';
import { Bib } from '@/components/venue/Bib';
import { useBackButton } from '@/hooks/useBackButton';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { dropArrival, getOwnerless, giveOwner, hasArrived, ignore, removeLine, showTime, suggestExtra } from '@/lib/finish';
import { countEntrants } from '@/lib/planText';
import { getTeamSize } from '@/lib/relay';
import { STOPPED } from '@/lib/scoring';
import { PersonPicker } from '../PersonPicker';
import { QueueNotice } from '../QueueNotice';
import { COURSES, nameRacer } from './finishText';
import type { Finish } from './useFinish';

const TITLE = 'break-words font-display text-[26px] font-bold leading-tight';

/** Antes de terminar: os tempos sem dono, quem correu pela equipe e quem não chegou */
export function ClosingStep({ finish }: { finish: Finish }) {
  const { draft, change, racers, results, missing, venue, decimals, isPaper, isTeam } = finish;
  const [view, setView] = useState<'find' | 'extra' | null>(null);
  useBackButton(view ? 1 : 0, () => setView(null));
  const [picked, setPicked] = useState<Record<string, string[]>>({});

  const [ownerless] = getOwnerless(draft);
  if (ownerless) {
    const { id, number, batch } = ownerless;
    const act = (update: typeof ignore) => { change(current => update(current, id)); setView(null); };
    const time = showTime(ownerless.at, decimals);
    const choices: Choice<'find' | 'extra' | 'ignore'>[] = [
      { value: 'find', label: 'Achar pelo nome' },
      { value: 'extra', label: isPaper ? 'Apagar esta linha' : 'Foi toque a mais' },
      { value: 'ignore', label: 'Deixar sem dono', hint: 'O tempo não vai para ninguém' },
    ];
    const isAlone = draft.arrivals.filter(arrival => arrival.batch === batch).length === 1;
    return (
      <>
        <p className={TITLE}>{view === 'extra' ? 'Qual foi o toque a mais?' : `${time} é de quem?`}</p>
        {number && view !== 'extra' && <p>Você digitou {number}, e ninguém tem este número.</p>}
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
          {view === 'find' ? (
            <PersonPicker
              people={racers.filter(racer => !hasArrived(draft, racer)).map(racer => ({ id: racer.key, label: nameRacer(racer), hint: finish.getEntrant(racer).branchName, number: racer.number }))}
              onPick={key => act((current, arrival) => giveOwner(current, arrival, key, Date.now()))}
            />
          ) : view === 'extra' ? (
            <ChoiceList
              label="Toques"
              choices={suggestExtra(draft, id).map(({ arrival, gap }) => {
                const racer = racers.find(({ key }) => key === arrival.owner);
                return { value: String(arrival.id), label: `${showTime(arrival.at, decimals)}, ${racer ? nameRacer(racer) : 'sem número'}`, hint: gap === null ? 'O primeiro' : `${(gap / 1000).toFixed(1).replace('.', ',')} s depois do anterior` };
              })}
              value={null}
              onPick={extra => { change(current => dropArrival(current, Number(extra))); setView(null); }}
            />
          ) : (
            <ChoiceList
              label="De quem é"
              choices={choices}
              value={null}
              onPick={choice => {
                if (choice === 'ignore') act(ignore);
                else if (choice === 'extra' && isPaper) act(removeLine);
                else if (choice === 'extra' && isAlone) act(dropArrival);
                else setView(choice);
              }}
            />
          )}
        </div>
        {view && <Button variant="outline" className="h-12 shrink-0" onClick={() => setView(null)}>Voltar</Button>}
      </>
    );
  }

  const crowded = racers.find(racer => results.has(racer.key) && !finish.getRan(racer));
  if (crowded) {
    const { members = [] } = finish.getEntrant(crowded);
    const size = getTeamSize(finish.races.find(({ modality }) => modality.id === crowded.raceId)!.fields);
    const ids = picked[crowded.key] ?? [];
    const save = (ran: string[]) => change(current => ({ ...current, ran: { ...current.ran, [crowded.key]: ran } }));
    return (
      <>
        <p className={TITLE}>Quem correu pela {crowded.name}?</p>
        <p>O tempo vai só para quem correu. Marque {size}.</p>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
          <ToggleList
            label="Pessoas da equipe"
            options={members.map(({ athleteId, name }) => ({ value: athleteId, label: name }))}
            selected={ids}
            onToggle={(id, isOn) => setPicked({ ...picked, [crowded.key]: isOn ? [...ids, id] : ids.filter(other => other !== id) })}
          />
        </div>
        <Button className="h-14 shrink-0 text-lg font-bold" disabled={ids.length !== size} onClick={() => save(ids)}>{ids.length === size ? 'Continuar' : `Marcados: ${ids.length} de ${size}`}</Button>
        <Button variant="ghost" className="h-12 shrink-0" onClick={() => save(members.map(({ athleteId }) => athleteId))}>Não sei, dar a todos</Button>
      </>
    );
  }

  const unknown = missing.filter(({ key }) => !draft.absent.includes(key));
  const stopped = unknown.filter(({ key }) => draft.stopped.includes(key));
  const restCount = unknown.length - stopped.length;
  const toggle = (key: string) => change(current => ({
    ...current, stopped: current.stopped.includes(key) ? current.stopped.filter(other => other !== key) : [...current.stopped, key],
  }));
  return (
    <>
      <p className={TITLE}>
        {unknown.length === 0 ? 'Todos têm resposta' : `${countEntrants(unknown.length, isTeam)} ${isPaper ? (unknown.length === 1 ? 'não está na folha' : 'não estão na folha') : unknown.length === 1 ? 'não chegou' : 'não chegaram'}`}
      </p>
      {unknown.length > 0 && <p>Toque em quem largou e parou no caminho.</p>}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {unknown.length > 0 && (
          <div className="board board-track">
            <div className={`start-scene is-${venue}`}>
              <ul className="start-ground start-crowd" aria-label="Quem não chegou">
                {unknown.map(racer => {
                  const { branchName, isWoman } = finish.getEntrant(racer);
                  const isStopped = stopped.includes(racer);
                  return (
                    <li key={racer.key}>
                      <Bib
                        name={racer.name}
                        number={racer.number}
                        isWoman={isWoman}
                        color={finish.getColor(branchName)}
                        tone={isStopped ? 'selected' : undefined}
                        detail={isStopped ? STOPPED : branchName}
                        onPick={() => toggle(racer.key)}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
        {stopped.length > 0 && <ul className="mt-3 space-y-1">{stopped.map(racer => <li key={racer.key}><strong>{nameRacer(racer)}</strong>: não terminou</li>)}</ul>}
        {restCount > 0 && (
          <p className="mt-3">
            {stopped.length === 0 ? (restCount === 1 ? 'Quem falta fica' : `Os ${restCount} ficam`) : restCount === 1 ? 'O outro fica' : `Os outros ${restCount} ficam`} como "Não compareceu".
          </p>
        )}
      </div>
      <Button className="h-20 shrink-0 flex-col gap-0.5" onClick={finish.finish}>
        <span className="text-sm font-medium">{isPaper ? 'A folha acabou' : `Ninguém mais ${(venue && COURSES[venue]) ?? 'no percurso'}`}</span>
        <span className="font-display text-3xl font-bold uppercase leading-none">Terminar</span>
      </Button>
    </>
  );
}

interface FinishSummaryProps {
  finish: Finish;
  /** Mostrar a lista da prova, para conferir */
  onConfirm: (raceId: number) => void;
  /** Alguém ainda chegou, ou faltou uma linha */
  onReopen: () => void;
}

/** Terminou: quantos, o que ainda não foi enviado e o próximo passo */
export function FinishSummary({ finish, onConfirm, onReopen }: FinishSummaryProps) {
  const { draft, change, racers, races, missing, isPaper } = finish;
  const timed = racers.filter(racer => hasArrived(draft, racer)).length;
  const stoppedCount = missing.filter(({ key }) => draft.stopped.includes(key)).length;
  const missedCount = missing.length - stoppedCount;
  const parts = [
    `${timed} com tempo`,
    ...(stoppedCount > 0 ? [`${stoppedCount} não ${stoppedCount === 1 ? 'terminou' : 'terminaram'}`] : []),
    ...(missedCount > 0 ? [`${missedCount} não ${missedCount === 1 ? 'compareceu' : 'compareceram'}`] : []),
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto py-4 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 shrink-0 text-primary" />
      <ul className={TITLE}>{parts.map(part => <li key={part}>{part}</li>)}</ul>
      <QueueNotice className="text-left" />
      <p>Os atletas veem o tempo assim que ele é enviado, com o aviso de que ainda pode mudar. Agora confira os resultados.</p>
      <div className="mt-auto grid gap-2">
        {races.map(({ modality }) => (
          <Button key={modality.id} size="lg" className="h-auto min-h-14 whitespace-normal text-base" onClick={() => onConfirm(modality.id)}>
            {races.length === 1 ? 'Conferir os resultados' : `Conferir ${getModalityLabel(modality)}`}
          </Button>
        ))}
        <Button variant="outline" size="lg" className="h-14 text-base" onClick={() => { change(current => ({ ...current, isFinished: false })); onReopen(); }}>
          {isPaper ? 'Falta uma linha da folha' : 'Chegou mais alguém'}
        </Button>
      </div>
    </div>
  );
}
