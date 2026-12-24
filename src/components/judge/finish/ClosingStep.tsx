import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { Bib } from '@/components/venue/Bib';
import { useBackButton } from '@/hooks/useBackButton';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { dropArrival, getOwnerless, giveOwner, hasArrived, ignore, removeLine, showTime, suggestExtra } from '@/lib/finish';
import { countEntrants } from '@/lib/planText';
import { getTeamSize } from '@/lib/relay';
import { STOPPED } from '@/lib/scoring';
import { PersonPicker } from '../PersonPicker';
import { QueueNotice } from '../QueueNotice';
import { WhoRan } from '../WhoRan';
import { COURSES, nameRacer } from './finishText';
import type { Finish } from './useFinish';
import { bit, rich, t } from '@/i18n/t';

const TITLE = 'break-words font-display text-[26px] font-bold leading-tight';

/** Antes de terminar: os tempos sem dono, quem correu pela equipe e quem não chegou */
export function ClosingStep({ finish }: { finish: Finish }) {
  const { draft, change, racers, results, missing, venue, decimals, isPaper, isTeam } = finish;
  const [view, setView] = useState<'find' | 'extra' | null>(null);
  useBackButton(view ? 1 : 0, () => setView(null));

  if (!finish.isReady) return <p role="status" className="py-10 text-center">{t('Falta carregar os nomes de uma prova. Os tempos já estão guardados: confira a internet.')}</p>;

  const [ownerless] = getOwnerless(draft);
  if (ownerless) {
    const { id, number, batch } = ownerless;
    const act = (update: typeof ignore) => { change(current => update(current, id)); setView(null); };
    const time = showTime(ownerless.at, decimals);
    const choices: Choice<'find' | 'extra' | 'ignore'>[] = [
      { value: 'find', label: t('Achar pelo nome') },
      { value: 'extra', label: isPaper ? t('Apagar esta linha') : t('Foi toque a mais') },
      { value: 'ignore', label: t('Deixar sem dono'), hint: t('O tempo não vai para ninguém') },
    ];
    const isAlone = draft.arrivals.filter(arrival => arrival.batch === batch).length === 1;
    return (
      <>
        <p className={TITLE}>{view === 'extra' ? t('Qual foi o toque a mais?') : t`${time} é de quem?`}</p>
        {number && view !== 'extra' && <p>{t`Você digitou ${number}, e ninguém tem este número.`}</p>}
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
          {view === 'find' ? (
            <PersonPicker
              people={racers.filter(racer => !hasArrived(draft, racer)).map(racer => ({ id: racer.key, label: nameRacer(racer), hint: finish.getEntrant(racer).branchName, number: racer.number }))}
              onPick={key => act((current, arrival) => giveOwner(current, arrival, key, Date.now()))}
            />
          ) : view === 'extra' ? (
            <ChoiceList
              label={t('Toques')}
              choices={suggestExtra(draft, id).map(({ arrival, gap }) => {
                const racer = racers.find(({ key }) => key === arrival.owner);
                return { value: String(arrival.id), label: t`${showTime(arrival.at, decimals)}, ${racer ? nameRacer(racer) : bit`sem número`}`, hint: gap === null ? t('O primeiro') : t`${(gap / 1000).toFixed(1).replace('.', ',')} s depois do anterior` };
              })}
              value={null}
              onPick={extra => { change(current => dropArrival(current, Number(extra))); setView(null); }}
            />
          ) : (
            <ChoiceList
              label={t('De quem é')}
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
        {view && <Button variant="outline" className="h-12 shrink-0" onClick={() => setView(null)}>{t('Voltar')}</Button>}
      </>
    );
  }

  const crowded = racers.find(racer => results.has(racer.key) && !finish.getRan(racer) && !finish.isOverruled(racer));
  if (crowded) {
    const { members = [] } = finish.getEntrant(crowded);
    return (
      <>
        <p className={TITLE}>{t`Quem competiu pela ${crowded.name}?`}</p>
        <WhoRan
          key={crowded.key}
          members={members}
          size={getTeamSize(finish.races.find(({ modality }) => modality.id === crowded.raceId)!.fields)}
          onSave={ran => change(current => ({ ...current, ran: { ...current.ran, [crowded.key]: ran } }))}
        />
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
        {unknown.length === 0 ? t('Todos têm resposta') : t`${countEntrants(unknown.length, isTeam)} ${isPaper ? (unknown.length === 1 ? bit`não está na folha` : bit`não estão na folha`) : unknown.length === 1 ? bit`não chegou` : bit`não chegaram`}`}
      </p>
      {unknown.length > 0 && <p>{t('Toque em quem largou e parou no caminho.')}</p>}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {unknown.length > 0 && (
          <div className="board board-track">
            <div className={`start-scene is-${venue}`}>
              <ul className="start-ground start-crowd" aria-label={t('Quem não chegou')}>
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
        {stopped.length > 0 && <ul className="mt-3 space-y-1">{stopped.map(racer => <li key={racer.key}>{rich`${<strong>{nameRacer(racer)}</strong>}: não terminou`}</li>)}</ul>}
        {restCount > 0 && (
          <p className="mt-3">
            {t`${stopped.length === 0 ? (restCount === 1 ? bit`Quem falta fica` : bit`Os ${restCount} ficam`) : restCount === 1 ? bit`O outro fica` : bit`Os outros ${restCount} ficam`} como "Não compareceu".`}
          </p>
        )}
      </div>
      <Button className="h-20 shrink-0 flex-col gap-0.5" onClick={finish.finish}>
        <span className="text-sm font-medium">{isPaper ? t('A folha acabou') : t`Ninguém mais ${(venue && COURSES[venue]) ?? bit`no percurso`}`}</span>
        <span className="font-display text-3xl font-bold uppercase leading-none">{t('Terminar')}</span>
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
  // Desclassificado, ou com a nota apagada, na ficha: chegou, mas ficou sem tempo
  const timed = racers.filter(racer => hasArrived(draft, racer) && (racer.saved || !racer.isCorrected)).length;
  const stoppedCount = missing.filter(({ key }) => draft.stopped.includes(key)).length;
  const missedCount = missing.length - stoppedCount;
  const parts = [
    t`${timed} com tempo`,
    ...(stoppedCount > 0 ? [t`${stoppedCount} não ${stoppedCount === 1 ? bit`terminou` : bit`terminaram`}`] : []),
    ...(missedCount > 0 ? [t`${missedCount} não ${missedCount === 1 ? bit`compareceu` : bit`compareceram`}`] : []),
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto py-4 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 shrink-0 text-primary" />
      <ul className={TITLE}>{parts.map(part => <li key={part}>{part}</li>)}</ul>
      <QueueNotice className="text-left" />
      <p>{t('Os atletas veem o tempo assim que ele é enviado, com o aviso de que ainda pode mudar. Agora confira os resultados.')}</p>
      <div className="mt-auto grid gap-2">
        {races.map(({ modality }) => (
          <Button key={modality.id} size="lg" className="h-auto min-h-14 whitespace-normal text-base" onClick={() => onConfirm(modality.id)}>
            {races.length === 1 ? t('Conferir os resultados') : t`Conferir ${getModalityLabel(modality)}`}
          </Button>
        ))}
        <Button variant="outline" size="lg" className="h-14 text-base" onClick={() => { change(current => ({ ...current, isFinished: false })); onReopen(); }}>
          {isPaper ? t('Falta uma linha da folha') : t('Chegou mais alguém')}
        </Button>
      </div>
    </div>
  );
}
