import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardPen, Plus, Timer } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { FinalPicker } from '@/components/plan/FinalPicker';
import { Button } from '@/components/ui/button';
import { ChoiceList, NumberChoice } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PieceData } from '@/components/venue/Piece';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useHeatDrafts } from '@/hooks/useHeatDrafts';
import { useRace } from '@/hooks/useRace';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { readOwnLane, writeOwnLane } from '@/lib/heatDraft';
import { getHeatNumbers, getRunnerId, isFinal, listLanes } from '@/lib/heats';
import { countEntrants, toSentence } from '@/lib/planText';
import { getMark, getStep, type HeatDraft, isRunning, isWaitingNames, newDraft, type RacePerson } from '@/lib/race';
import { FINAL_HEAT, MISSED, SITUATION_KEY } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { ConfirmScores } from '../ConfirmScores';
import type { LauncherProps } from '../launchers';
import { LauncherShell, SCROLL_AREA } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { describeUnmade } from './describeUnmade';
import { EditTime } from './EditTime';
import { HeatBoard } from './HeatBoard';
import { HeatLauncher } from './HeatLauncher';
import { HeatPaper } from './HeatPaper';
import { bit, t, tSaved } from '@/i18n/t';

/** Nulo: nota antiga, lançada sem bateria */
type Heat = number | null;
const HEAT_PARAM = 'bateria';
/** Cresce com a letra do aparelho */
const BIG_BUTTON = 'h-auto min-h-16 w-full whitespace-normal text-xl font-bold leading-tight';
const toParam = (heat: Heat) => heat === null ? 'sem' : String(heat);

/** A prova com raias para o juiz: escolher a bateria, cronometrar ou passar do papel, corrigir e conferir */
export function HeatScores(props: LauncherProps) {
  const { canEdit, context } = props;
  const race = useRace(props);
  const { judgeId, eventId, modality, runners } = race;
  const { drafts, change, isStored } = useHeatDrafts(judgeId, eventId, modality.id);
  /** O que está aberto por cima: "cronometro", "papel", "raia:5" ou "pessoa:<id>:<raia>" */
  const panel = useUrlPanel('lancar');
  const [params, setParams] = useSearchParams();
  const [ownLane, setOwnLane] = useState(() => readOwnLane(judgeId, modality.id));
  /** Aberta à mão, ainda sem ninguém */
  const [newHeat, setNewHeat] = useState<number | null>(null);
  /** Muda quando a tela de cronometrar tem de começar do zero, em outra bateria */
  const [launch, setLaunch] = useState(0);
  const [question, setQuestion] = useState<'lane' | 'discard' | 'final' | null>(null);
  // Com o relógio correndo, a montagem não pode mudar embaixo do dedo
  usePauseRefresh(Object.values(drafts).some(isRunning));

  const getRunner = (id: string, heat: Heat) => runners.find(runner => runner.id === id && runner.heat === heat);
  const getPlanned = (heat: Heat): RacePerson[] => runners.filter(runner => runner.heat === heat).map(({ id, lane }) => ({ id, lane }));
  /** Quem o juiz pôs em uma raia fica no lugar de quem a montagem tinha ali */
  const getPeople = (heat: Heat): RacePerson[] => {
    const chosen = (heat !== null && drafts[heat]?.people) || [];
    return [...chosen, ...getPlanned(heat).filter(({ id, lane }) =>
      !chosen.some(other => other.id === id) && (getRunner(id, heat)?.score || !chosen.some(other => other.lane !== null && other.lane === lane)))];
  };
  const getOwn = (heat: Heat) => ownLane === null ? getPeople(heat) : getPeople(heat).filter(({ lane }) => lane === ownLane);
  const isPending = (heat: Heat) => heat !== null && !!drafts[heat] && getStep(drafts[heat]) !== 'ready';
  const isDone = (heat: Heat) => !isPending(heat) && getOwn(heat).length > 0 && getOwn(heat).every(({ id }) => getRunner(id, heat)?.score);

  const numbers = [...new Set([...getHeatNumbers(runners), ...Object.keys(drafts).map(Number).filter(heat => heat !== FINAL_HEAT), ...(newHeat === null ? [] : [newHeat])])];
  const regular = numbers.length > 0 ? numbers.sort((a, b) => a - b) : [1];
  const hasFinal = runners.some(isFinal) || !!drafts[FINAL_HEAT] || (race.allowsFinal && regular.length > 1);
  const heats: Heat[] = [...(runners.some(({ heat }) => heat === null) ? [null] : []), ...regular, ...(hasFinal ? [FINAL_HEAT] : [])];
  const findOpen = (from: Heat[]) => from.find(heat => getOwn(heat).length > 0 && !isDone(heat));
  // Escolhida só ao abrir: se mudasse a cada resultado, a bateria trocaria na frente do juiz
  const [firstHeat] = useState(() => heats.find(heat => heat !== null && drafts[heat] && isRunning(drafts[heat])) ?? findOpen(heats) ?? heats.at(-1)!);
  // Pelo lugar na lista: a bateria encontrada pode ser a nula, das notas antigas
  const asked = heats.findIndex(other => toParam(other) === params.get(HEAT_PARAM));
  const heat = asked !== -1 ? heats[asked] : heats.includes(firstHeat) ? firstHeat : heats[0];

  const [kind, value, valueLane] = panel.value?.split(':') ?? [];

  const people = getPeople(heat);
  const own = getOwn(heat);
  const draft = heat === null ? undefined : drafts[heat];
  const heatName = race.describeHeat(heat);
  const nextHeat = race.hasPlan
    ? findOpen([...heats.slice(heats.indexOf(heat) + 1), ...heats.slice(0, heats.indexOf(heat))].filter(other => other !== null)) ?? null
    : heat === FINAL_HEAT || heat === null ? null : heat + 1;

  /** Quem já não veio não é esperado na chegada */
  const createDraft = (): HeatDraft => newDraft(own, Object.fromEntries(own
    .filter(({ id }) => getRunner(id, heat)?.score?.values[SITUATION_KEY]?.text === MISSED)
    .map(({ id }) => [id, { situation: MISSED }])));
  /** Até a largada, quem a organização põe na bateria aparece também para quem já mexeu nela */
  const getDraft = (current?: HeatDraft) => !current ? createDraft() : getStep(current) === 'ready' ? { ...current, people: own } : current;
  const lastHeat = useRef(heat);
  const goToHeat = (next: Heat, others: Record<string, string> = {}) => {
    lastHeat.current = next;
    setParams({ ...Object.fromEntries(params), [HEAT_PARAM]: toParam(next), ...others }, { replace: true, state: window.history.state?.usr });
  };
  // Quem passou para a bateria 2 dentro do cronômetro sai na 2, e não na que estava aberta antes dele
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (heat !== lastHeat.current) goToHeat(lastHeat.current); }, [heat]);
  const goToNext = () => {
    if (!race.hasPlan) setNewHeat(nextHeat);
    setLaunch(launch + 1);
    goToHeat(nextHeat, { lancar: kind === 'papel' ? kind : 'cronometro' });
  };
  /** A conferência fica no lugar da tela de lançar: o voltar do celular leva à bateria */
  const confirm = () => {
    const next = new URLSearchParams(params);
    next.delete('lancar');
    next.set('conferir', String(modality.id));
    setParams(next, { replace: true, state: window.history.state?.usr });
  };
  /** Quem a tela já conhecia só pelo rascunho da final agora está nas notas */
  const closePaper = (then: () => void) => () => {
    if (draft && isDone(heat)) change(heat!, () => null);
    then();
  };

  /** O que já foi dito no cronômetro aparece aqui também, antes de ser enviado */
  const readShown = (id: string) => {
    if (draft && isPending(heat) && draft.people.some(person => person.id === id)) return getMark(draft, id);
    const score = getRunner(id, heat)?.score;
    return score ? race.readMark(score) : null;
  };
  const places = people
    .flatMap(({ id }) => { const mark = readShown(id); return mark && 'ms' in mark ? [{ id, ms: mark.ms }] : []; })
    .sort((a, b) => a.ms - b.ms);
  /** Duas pessoas na mesma raia: fica nela quem chegou, e a outra vem embaixo */
  const hasTime = (id: string) => Number(places.some(place => place.id === id));
  const seated = [...people].sort((a, b) => hasTime(b.id) - hasTime(a.id));
  const getPiece = ({ id, lane }: RacePerson): PieceData => {
    const mark = readShown(id);
    const onPick = canEdit && !isPending(heat) && race.canSave(id) ? () => panel.open(`pessoa:${id}${lane === null ? '' : `:${lane}`}`) : undefined;
    if (race.getRefusal(id)) return { onPick, tone: 'you', action: race.getRefusal(id)!.type === 'refused' ? t('Não foi aceito. Toque aqui') : t('Precisa de você. Toque aqui') };
    if (!mark) return { onPick, ...(!race.canSave(id) && { detail: t('Sem atletas na equipe') }) };
    if ('situation' in mark) return { onPick, tone: 'muted', detail: tSaved(mark.situation) };
    return { onPick, result: race.describeMark(mark).replace(' s', '') };
  };

  // Quem marca uma raia só confere de uma vez, e quem marca todas, uma bateria por vez
  const confirmed = (ownLane === null ? [heat] : heats).flatMap(other => getOwn(other).map(({ id }) => ({
    id: `${toParam(other)}:${id}`,
    name: ownLane === null || other === null ? race.getName(id) : `${race.getName(id)}, ${race.describeHeat(other)}`,
    scores: race.scores.filter(score => score.judgeId === judgeId && score.heat === other && getRunnerId(score) === id),
  })));
  const otherJudge = people.filter(({ id }) => { const score = getRunner(id, heat)?.score; return score && score.judgeId !== judgeId; }).length;
  const unmade = people.filter(({ id }) => !race.canSave(id)).map(({ id }) => race.getName(id));
  const isComplete = isDone(heat);
  /** O juiz mudou as raias antes da largada, ou a organização mudou depois dele */
  const listSeats = (seats: RacePerson[]) => seats.map(({ id, lane }) => `${lane}:${id}`).sort().join();
  const isChanged = !!draft && !isPending(heat) && getPlanned(heat).length > 0 && listSeats(getPlanned(heat)) !== listSeats(people);

  const getDraftState = (current: HeatDraft) => {
    if (isWaitingNames(current)) return [t('Faltam os nomes'), t('Colocar os nomes')];
    if (isRunning(current)) return [t('O relógio está correndo'), t('Voltar ao cronômetro')];
    return [t('Falta enviar os tempos'), t('Ver e enviar')];
  };

  return (
    <div className="space-y-4">
      {(heats.length > 1 || !race.hasPlan) && (
        <section aria-label={t('Baterias')} className="space-y-2">
          <h3 className="text-lg font-semibold">{t('Escolha a bateria')}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
            {heats.map(other => {
              const isShown = other === heat;
              const isTimed = isPending(other);
              const label = toSentence(race.describeHeat(other));
              return (
                <button
                  key={toParam(other)}
                  type="button"
                  aria-pressed={isShown}
                  aria-label={t`${label}${isTimed ? bit`, falta enviar` : isDone(other) ? bit`, com resultado` : bit``}`}
                  onClick={() => goToHeat(other)}
                  className={cn(
                    'relative flex min-h-14 items-center justify-center rounded-xl border-2 px-2 font-display text-2xl font-bold leading-none transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    other === FINAL_HEAT && 'col-span-2', other === null && 'col-span-2 text-xl',
                    isShown ? 'border-olimpics-green-deep bg-olimpics-green-deep text-white' : 'border-input bg-card hover:border-primary/60',
                  )}
                >
                  {other === null || other === FINAL_HEAT ? label : other}
                  {isTimed ? <Timer aria-hidden className={cn('ml-1.5 h-5 w-5', !isShown && 'text-olimpics-orange-strong')} />
                    : isDone(other) && <Check aria-hidden strokeWidth={3} className={cn('ml-1.5 h-5 w-5', !isShown && 'text-primary')} />}
                </button>
              );
            })}
            {canEdit && !race.hasPlan && (
              <button
                type="button"
                onClick={() => { const next = regular.at(-1)! + 1; setNewHeat(next); goToHeat(next); }}
                className="col-span-2 flex min-h-14 items-center justify-center rounded-xl border-2 border-dashed border-input px-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus aria-hidden className="mr-1 h-5 w-5" />
                {t('Nova bateria')}
              </button>
            )}
          </div>
        </section>
      )}

      <section aria-label={toSentence(heatName)} className="sm:rounded-2xl sm:border sm:bg-card sm:p-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-6">
        <div className="space-y-3">
          <h3 className="font-display text-3xl font-bold leading-none">
            {toSentence(heatName)}{people.length > 0 && `, ${countEntrants(people.length, race.isTeam)}`}
          </h3>
          {canEdit && heat !== null && (heat === FINAL_HEAT && people.length === 0 ? (
            <>
              <p>{t('Depois das baterias, escolha quem vai para a final. Os melhores já vêm marcados.')}</p>
              <Button className={BIG_BUTTON} onClick={() => setQuestion('final')}>{t('Escolher quem faz a final')}</Button>
            </>
          ) : draft && isPending(heat) ? (
            <div className="space-y-3 rounded-xl bg-amber-50 p-3 text-amber-950 ring-2 ring-olimpics-orange-primary">
              <p className="flex items-center gap-2 font-display text-2xl font-bold leading-none"><Timer aria-hidden className="h-6 w-6 shrink-0" />{getDraftState(draft)[0]}</p>
              {unmade.length > 0 && !isRunning(draft) && <p>{describeUnmade(unmade)}</p>}
              <Button
                className={BIG_BUTTON}
                disabled={!isRunning(draft) && draft.people.every(({ id }) => !race.canSave(id) || !getMark(draft, id))}
                onClick={() => panel.open('cronometro')}
              >
                {getDraftState(draft)[1]}
              </Button>
              <Button variant="ghost" className="h-12 w-full underline" onClick={() => setQuestion('discard')}>{t('Descartar estes tempos')}</Button>
            </div>
          ) : (
            <>
              <Button variant={isComplete ? 'outline' : 'default'} className={BIG_BUTTON} onClick={() => panel.open('cronometro')}>
                <Timer aria-hidden className="mr-2 h-6 w-6" />
                {isComplete ? t('Cronometrar de novo') : t('Cronometrar')}
              </Button>
              {(!isComplete || !race.hasPlan) && (
                <Button variant="outline" className="h-14 w-full text-lg" onClick={() => panel.open('papel')}>
                  <ClipboardPen aria-hidden className="mr-2 h-5 w-5" />
                  {t('Passar do papel')}
                </Button>
              )}
              {isChanged && (
                <p className="flex flex-wrap items-center text-sm">
                  {t('Você mudou as raias desta bateria.')}
                  <Button variant="ghost" className="px-2 text-primary underline" onClick={() => change(heat, () => null)}>{t('Usar a montagem')}</Button>
                </p>
              )}
              <p className="flex flex-wrap items-center text-sm">
                {t`Você marca ${ownLane === null ? bit`todas as raias` : bit`só a raia ${ownLane}`}.`}
                <Button variant="ghost" className="px-2 text-primary underline" onClick={() => setQuestion('lane')}>{t('Mudar')}</Button>
              </p>
            </>
          ))}
          {otherJudge > 0 && <p className="text-sm">{t`Outro juiz já lançou ${countEntrants(otherJudge, race.isTeam)} desta bateria.`}</p>}
        </div>
        {(people.length > 0 || heat !== FINAL_HEAT) && (
          <div className="mt-4 pb-1.5 lg:mt-0">
            <HeatBoard
              race={race}
              label={toSentence(heatName)}
              people={seated}
              lane={null}
              isRacing={isPending(heat) || undefined}
              getPiece={getPiece}
              onPickFree={canEdit && heat !== null && !isPending(heat) ? lane => panel.open(`raia:${lane}`) : undefined}
            />
          </div>
        )}
      </section>

      {canEdit && (
        // Irmãos com a mesma chave deixariam na tela cópias velhas deste botão
        <ConfirmScores
          key={`conferir:${toParam(heat)}`}
          modalityId={modality.id}
          context={ownLane === null ? toSentence(heatName) : t`Raia ${ownLane}, todas as baterias`}
          fields={context.fields}
          entries={confirmed}
          waitingCount={own.filter(({ id }) => race.isWaiting(id)).length}
        />
      )}

      {canEdit && kind === 'cronometro' && heat !== null && (
        <HeatLauncher
          key={`cronometro:${launch}`}
          race={race}
          heat={heat}
          draft={getDraft(draft)}
          change={update => change(heat, current => update(getDraft(current)))}
          isStored={isStored}
          lane={ownLane}
          isFirst={race.scores.length === 0 && Object.values(drafts).every(({ start }) => !start)}
          otherHeats={heats.filter((other): other is number => other !== null && other !== heat && !drafts[other])}
          nextHeat={nextHeat}
          onChangeHeat={next => {
            change(next, () => ({ ...draft!, people: getOwn(next) }));
            change(heat, () => null);
            goToHeat(next);
          }}
          onNext={goToNext}
          onConfirm={confirm}
          onClose={panel.close}
        />
      )}
      {canEdit && kind === 'papel' && heat !== null && (
        <HeatPaper
          key={`papel:${toParam(heat)}`}
          race={race}
          heat={heat}
          people={own}
          lane={ownLane}
          nextHeat={nextHeat}
          onNext={closePaper(goToNext)}
          onConfirm={closePaper(confirm)}
          onClose={closePaper(panel.close)}
        />
      )}
      {canEdit && kind === 'raia' && (
        <LauncherShell title={`${toSentence(heatName)}, ${race.title}`} description={t`Raia ${value}`} screen="raia" onClose={panel.close} header={<p className="font-display text-3xl font-bold leading-none">{t`Quem está na raia ${value}?`}</p>}>
          <div className={SCROLL_AREA}>
            <PersonPicker people={race.listPeople(people.map(({ id }) => id))} onPick={id => goToHeat(heat, { lancar: `pessoa:${id}:${value}` })} />
          </div>
        </LauncherShell>
      )}
      {canEdit && kind === 'pessoa' && (
        <EditTime key={value} race={race} heat={heat} person={{ id: value, lane: Number(valueLane) || null }} people={people} onClose={panel.close} />
      )}

      {question === 'lane' && (
        <Dialog open onOpenChange={isOpen => { if (!isOpen) setQuestion(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t('Qual raia você marca?')}</DialogTitle>
              <DialogDescription>{t('Escolha uma quando há um juiz em cada raia.')}</DialogDescription>
            </DialogHeader>
            {(() => {
              const pick = (lane: number | null) => { setOwnLane(lane); writeOwnLane(judgeId, modality.id, lane); setQuestion(null); };
              return (
                <div className="space-y-4">
                  <ChoiceList label={t('Todas')} choices={[{ value: 'all', label: t('Todas as raias') }]} value={ownLane === null ? 'all' : null} onPick={() => pick(null)} />
                  <NumberChoice label={t('Uma raia só')} numbers={listLanes(race.size)} value={ownLane ?? 0} onPick={pick} />
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>
      )}
      {question === 'discard' && (
        <ConfirmDialog
          title={t('Descartar estes tempos?')}
          description={heat === FINAL_HEAT ? t('Os tempos do cronômetro da final somem deste celular. Não dá para recuperar.') : t`Os tempos do cronômetro da ${heatName} somem deste celular. Não dá para recuperar.`}
          confirmLabel={t('Descartar')}
          destructive
          onConfirm={() => { change(heat!, () => null); setQuestion(null); }}
          onClose={() => setQuestion(null)}
        />
      )}
      {question === 'final' && (
        <FinalPicker
          modality={modality}
          fields={race.fields}
          entrants={race.entrants}
          runners={runners}
          size={race.size}
          onPick={places => {
            change(FINAL_HEAT, () => newDraft(places.map(({ id, lane }) => ({ id, lane }))));
            setQuestion(null);
            panel.open('cronometro');
          }}
          onClose={() => setQuestion(null)}
        />
      )}
    </div>
  );
}
