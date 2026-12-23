import { useCallback, useEffect, useRef, useState } from 'react';
import { getTeamColors } from '@/components/venue/Piece';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import type { Entrant } from '@/hooks/useEntrants';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { applyQueued } from '@/lib/api/scores';
import {
  type FinishDraft, type FinishResult, type FinishRules, getMissing, getRacerKey, getRacers, getResults, newFinish, type Racer, readClock, sortByNumber, toFinishChanges,
} from '@/lib/finish';
import { type FinishMode, getFinishKey, isOpenFinish, readFinish, writeFinish } from '@/lib/finishDraft';
import { getRaceScores, getRunnerId, getRunners, isFinal as isFinalHeat, readHeatPlan } from '@/lib/heats';
import { getPlanText } from '@/lib/planText';
import type { Instant } from '@/lib/race';
import { getStartGroup, nameRaces } from '@/lib/raceStart';
import { getLegs, getTeamSize } from '@/lib/relay';
import type { QueuedScore } from '@/lib/scoreQueue';
import { getHeatSettings, getResultText, getTimeField, MISSED, SITUATION_KEY, STOPPED } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { RaceVenue } from '@/lib/venues';
import type { LauncherProps } from '../launchers';
import { type FinishRace, useFinishRaces, useOpenRaces } from './useFinishRaces';

/** Até lá, um número corrigido nem chega ao atleta */
const SEND_AFTER_MS = 20_000;
/** Com poucas pessoas, os nomes no lugar do teclado: um toque é a chegada */
const NAMES_LIMIT = 8;
/** Na rua, segundo inteiro. Na pista, o décimo, e na piscina, o centésimo. */
const DECIMALS: Partial<Record<RaceVenue, number>> = { track: 1, pool: 2 };

const readInstant = (): Instant => ({ mono: performance.now(), wall: Date.now() });

/** `isKept`: a nota é de outro juiz ou de antes. A desta chegada ainda pode mudar de dono. */
function toRacers({ modality, fields, entrants, scores }: FinishRace, isFinal: boolean, isKept: (key: string, judgeId: string | null) => boolean): Racer[] {
  const own = getRaceScores(scores, entrants).filter(score => isFinalHeat(score) === isFinal);
  const runners = getRunners(readHeatPlan(fields), own, entrants.map(({ id }) => id)).filter(runner => isFinalHeat(runner) === isFinal);
  const waves = new Map(runners.map(({ id, heat }) => [id, heat]));
  const hasWaves = !isFinal && getHeatSettings(fields).enabled;
  return sortByNumber(entrants.filter(({ id }) => !isFinal || waves.has(id))).map(({ id, name, number }) => {
    const key = getRacerKey(modality.id, id);
    // Em ondas, mas ninguém montou: saem todos na primeira
    const wave = !hasWaves ? null : waves.size === 0 ? 1 : waves.get(id) ?? null;
    const kept = own.filter(score => getRunnerId(score) === id && isKept(key, score.judgeId));
    return {
      key, raceId: modality.id, id, name, number, wave, isUnplaced: hasWaves && wave === null,
      saved: kept.flatMap(({ values }) => getResultText(fields, values) ?? []).at(-1),
      isOut: kept.some(({ values }) => values[SITUATION_KEY]),
    };
  });
}

/** Uma chegada com tudo dela: quem corre, o relógio, o rascunho no aparelho e o envio das notas */
export function useFinish(props: LauncherProps, mode: FinishMode) {
  const { judgeId, modality, context } = props;
  const isPaper = mode === 'papel' || mode === 'final-papel';
  const isFinal = mode === 'final' || mode === 'final-papel';
  const queue = useScoreQueue();
  usePauseRefresh();

  const [saved] = useState(() => readFinish(judgeId, mode, modality.id));
  const key = saved?.key ?? getFinishKey(judgeId, mode, modality.id);
  const [stored, setStored] = useState<FinishDraft | null>(saved?.draft ?? null);
  const [isStored, setIsStored] = useState(true);

  const { others = [], isSettled } = useOpenRaces(props);
  const group = isFinal ? [] : getStartGroup(modality.id, [{ modalityId: modality.id, modality, fields: context.modelFields }, ...others]);
  const draft = stored ?? newFinish([modality.id, ...group]);
  const loaded = useFinishRaces(props, others.filter(({ modalityId }) => draft.races.includes(modalityId)));
  // Na ordem do rascunho, que é a das faixas dos papéis. Sem internet, o que está na fila também conta.
  const races = draft.races.flatMap(id => loaded.races.filter(race => race.modality.id === id)).map(race => ({
    ...race, scores: applyQueued(race.scores, judgeId, queue.waiting.filter(({ modalityId }) => modalityId === race.modality.id)),
  }));

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const change = useCallback((update: (draft: FinishDraft) => FinishDraft) => {
    const next = update(draftRef.current);
    draftRef.current = next;
    setStored(next);
    setIsStored(writeFinish(key, next));
  }, [key]);
  const readNow = useCallback((at: Instant = readInstant()) => {
    const { start, hasLeft } = draftRef.current;
    return start ? readClock({ start, hasLeft }, at) : 0;
  }, []);

  const allRacers = races.flatMap(race => toRacers(race, isFinal, (racerKey, scoreJudgeId) =>
    scoreJudgeId !== judgeId || draft.starts.length === 0 || draft.before.includes(racerKey)));
  const racers = getRacers(draft, allRacers);
  const venue = getModalityVenue(modality, context.modelFields) as RaceVenue | null;
  /** Na pista e na piscina, uma turma só sai depois que a outra chegou: cada uma tem o seu relógio */
  const isOneByOne = venue === 'track' || venue === 'pool';
  const getTurnStart = useCallback((at: number) =>
    isOneByOne ? Math.max(0, ...draftRef.current.starts.map(start => start.at).filter(start => start <= at)) : 0, [isOneByOne]);
  const readTurnClock = useCallback(() => { const at = readNow(); return at - getTurnStart(at); }, [readNow, getTurnStart]);
  const rules: FinishRules = { hasPacks: venue === 'bike', decimals: (venue && DECIMALS[venue]) ?? 0 };
  const results = getResults(draft, racers, rules);
  const missing = getMissing(draft, racers);

  const getRace = (raceId: number) => races.find(race => race.modality.id === raceId)!;
  const getEntrant = ({ raceId, id }: Racer): Entrant => getRace(raceId).entrants.find(entrant => entrant.id === id)!;
  /** Quem correu pela equipe. Nulo: há gente a mais e ninguém disse quem foi. */
  const getRan = (racer: Racer): string[] | null => {
    const entrant = getEntrant(racer);
    if (!entrant.members) return [racer.id];
    const { fields } = getRace(racer.raceId);
    const size = getTeamSize(fields);
    const legs = getLegs(entrant, readHeatPlan(fields), size).flatMap(member => member ? [member.athleteId] : []);
    if (legs.length === size) return legs;
    return entrant.members.length <= size ? entrant.members.map(({ athleteId }) => athleteId) : draft.ran[racer.key] ?? null;
  };
  const toQueued = (racer: Racer, result: FinishResult | string): QueuedScore[] => {
    const { modelId, fields } = getRace(racer.raceId);
    const { members } = getEntrant(racer);
    const changes = toFinishChanges(racer.wave, result, {
      heatKey: getHeatSettings(fields).key, timeKey: getTimeField(fields)!.chave_campo, decimals: rules.decimals, isFinal,
    });
    return (getRan(racer) ?? members!.map(({ athleteId }) => athleteId))
      .map(athleteId => ({ modelId, fields: [], modalityId: racer.raceId, athleteId, teamId: members ? Number(racer.id) : null, changes }));
  };

  /** Manda quem tem dono há pelo menos `age` milissegundos */
  const flush = (age: number) => {
    const due = racers.flatMap(racer => {
      const arrival = draftRef.current.arrivals.find(({ owner, isSent, ownedAt }) => owner === racer.key && !isSent && Date.now() - ownedAt! >= age);
      const result = results.get(racer.key);
      return arrival && result && getRan(racer) ? [{ racer, result, id: arrival.id }] : [];
    });
    if (due.length === 0) return;
    queue.add(due.flatMap(({ racer, result }) => toQueued(racer, result)));
    change(current => ({ ...current, arrivals: current.arrivals.map(arrival => due.some(({ id }) => id === arrival.id) ? { ...arrival, isSent: true } : arrival) }));
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  const hasUnsent = draft.arrivals.some(({ owner, isSent }) => owner && !isSent);
  useEffect(() => {
    if (!hasUnsent) return;
    const timer = setInterval(() => flushRef.current(SEND_AFTER_MS), 1000);
    return () => clearInterval(timer);
  }, [hasUnsent]);
  // Ao sair da tela, vai tudo o que já tem dono, e só fica no aparelho a chegada aberta, ou quem não veio e o juiz já marcou
  useEffect(() => () => {
    flushRef.current(0);
    const { isFinished, absent } = draftRef.current;
    if (!isOpenFinish(draftRef.current) && (isFinished || absent.length === 0)) writeFinish(key, null);
  }, [key]);
  // O mesmo juiz em duas abas: esta segue o que a outra guardou
  useEffect(() => {
    const follow = ({ key: changed, newValue }: StorageEvent) => {
      if (changed !== key || !newValue) return;
      // Cada aba conta o relógio contínuo desde que abriu
      draftRef.current = { ...JSON.parse(newValue), hasLeft: true };
      setStored(draftRef.current);
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, [key]);
  useEffect(() => {
    const leave = () => {
      if (!document.hidden || !draftRef.current.start) return;
      flushRef.current(0);
      change(current => ({ ...current, hasLeft: true }));
    };
    document.addEventListener('visibilitychange', leave);
    return () => document.removeEventListener('visibilitychange', leave);
  }, [change]);

  /** Todos com tempo ou motivo. Manda de novo quem já tinha ido: só a diferença é gravada. */
  const finish = () => {
    queue.add([
      ...racers.flatMap(racer => { const result = results.get(racer.key); return result ? toQueued(racer, result) : []; }),
      ...missing.flatMap(racer => toQueued(racer, draft.stopped.includes(racer.key) ? STOPPED : MISSED)),
    ]);
    change(current => ({ ...current, isFinished: true, arrivals: current.arrivals.map(arrival => arrival.owner ? { ...arrival, isSent: true } : arrival) }));
  };

  const raceNames = new Map(nameRaces(races.map(race => race.modality)).map((name, index) => [races[index].modality.id, name]));
  const getColor = getTeamColors(races.flatMap(race => race.entrants.map(({ branchName }) => branchName)));

  return {
    ...rules, modality, mode, isPaper, isFinal, isTeam: isTeamModality(modality), venue, text: getPlanText(context.modelFields),
    draft, change, isStored, readNow, readTurnClock, getTurnStart, isOneByOne, racers, results, missing, finish, getRan, getEntrant, getColor,
    races, raceNames, others, isReady: isSettled && loaded.isComplete, refreshPeople: loaded.refreshPeople,
    /** Sem teclado: toca no nome. `isInstant`: todos cabem na tela, e o toque no nome é a hora da chegada. */
    usesNames: racers.length <= NAMES_LIMIT || racers.every(({ number }) => !number),
    isInstant: racers.length <= NAMES_LIMIT,
    settled: racers.flatMap(({ key: racerKey, saved: time, isOut }) => time || isOut ? [racerKey] : []),
    /** Chegadas de outro juiz: só um celular marca */
    otherCount: racers.filter(({ raceId, id, saved: time }) => time
      && getRace(raceId).scores.some(score => score.judgeId !== judgeId && getRunnerId(score) === id)).length,
  };
}

export type Finish = ReturnType<typeof useFinish>;
