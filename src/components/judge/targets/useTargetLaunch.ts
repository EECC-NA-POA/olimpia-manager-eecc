import { useMemo, useRef, useState } from 'react';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { applyQueued, type ScoreChanges } from '@/lib/api/scores';
import { getRunnerId, getRunners, readHeatPlan } from '@/lib/heats';
import { getCalculation, getHeatSettings, LANE_KEY, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import {
  getSeatKey, listSeats, readDevice, readShooter, seatPerson, type Shooter, type StationState, type TargetDevice, writeDevice,
} from '@/lib/targetLaunch';
import { getStations, joinTargetScores, readTargetRules, type Station } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import type { LauncherProps } from '../launchers';

export interface Seat {
  lane: number;
  shooter?: Shooter;
  /** Sem montagem: o juiz disse que não há ninguém nesta letra */
  isNobody: boolean;
}

export type TargetLaunch = NonNullable<ReturnType<typeof useTargetLaunch>>;

/** Tudo o que as telas de lançar usam: quem está em cada lugar, as séries e como gravar. Nulo sem as séries nas regras. */
export function useTargetLaunch({ judgeId, modality, context, entrants }: LauncherProps) {
  const queue = useScoreQueue();
  const { modelId, modelFields, fields, scores } = context;
  const isTeam = isTeamModality(modality);
  const [device, setDevice] = useState(() => readDevice(judgeId, modality.id));
  const deviceRef = useRef({ device, isStored: true });
  /** Já lançou alguma coisa desde que abriu a página: antes disso não há o que dizer sobre o envio */
  const [hasSaved, setHasSaved] = useState(false);

  const calculation = getCalculation(fields);
  const rules = readTargetRules(modelFields, getModalityVenue(modality, modelFields) as RoundVenue | null);
  const saved = useMemo(() => {
    const plan = readHeatPlan(modelFields);
    const valid = scores.filter(({ teamId }) => (teamId !== null) === isTeam);
    const current = applyQueued(valid, judgeId, queue.waiting.filter(({ modalityId }) => modalityId === modality.id))
      // Dois juízes na mesma série: nesta tela vale a deste, mesmo que a do outro seja mais nova
      .sort((a, b) => Number(a.judgeId === judgeId) - Number(b.judgeId === judgeId));
    return { plan, current, joined: joinTargetScores(current, modelFields, plan) };
  }, [modelFields, scores, isTeam, judgeId, queue.waiting, modality.id]);
  if (!calculation) return null;

  const { parts, result } = calculation;
  const { plan, current, joined } = saved;
  // Equipe sem atletas não tem em quem gravar
  const shooters = entrants.filter(({ members }) => members?.length !== 0).map(person => readShooter(rules, calculation, joined.find(score => getRunnerId(score) === person.id)?.values ?? {}, {
    id: person.id, name: person.name, number: person.number, branchName: person.branchName, isWoman: person.isWoman,
  }));
  const runners = getRunners(plan, joined, entrants.map(({ id }) => id));
  const seats = listSeats(runners, device);
  const stations = getStations(rules);
  const { key: heatKey, enabled: hasTurns } = getHeatSettings(modelFields);

  const places = [...seats.keys()].map(key => Number(key.split(':')[0]));
  const inTurn = rules.targets * rules.perTarget;
  // Sem montagem, os turnos que a turma toda precisa
  const turnCount = Math.max(1, ...places, plan ? 0 : Math.ceil(entrants.length / inTurn));

  const updateDevice = (change: (device: TargetDevice) => TargetDevice) => {
    // Parte do que está no aparelho: outra aba pode ter lançado nesse meio-tempo
    const next = change(deviceRef.current.isStored ? readDevice(judgeId, modality.id) : deviceRef.current.device);
    deviceRef.current = { device: next, isStored: writeDevice(judgeId, modality.id, next) };
    setDevice(next);
  };

  const findSeat = (id: string) => {
    const [turn, lane] = [...seats].find(([, current]) => current === id)?.[0].split(':').map(Number) ?? [];
    return turn ? { turn, lane } : null;
  };

  /** Só o que este juiz lançou */
  const getOwn = (id: string) => current.filter(score => score.judgeId === judgeId && getRunnerId(score) === id);

  /** Devolve o que estava gravado, para desfazer */
  const save = ({ id }: Shooter, seat: { turn: number; lane: number } | null, changes: ScoreChanges): ScoreChanges => {
    setHasSaved(true);
    const mine = getOwn(id);
    const own = mine.at(-1)?.values ?? {};
    // Regra de antes não tem turno: a tela antiga, aberta em outra aba, não acha a nota que diz um e grava outra. Vale a última
    const saysTurn = !!own[heatKey] || (hasTurns && mine.length < 2);
    // Sem o turno, a nota que já diz um não seria achada e nasceria outra
    const place = seat && saysTurn
      ? { [heatKey]: { value: seat.turn, text: String(seat.turn) }, [LANE_KEY]: { value: seat.lane, text: String(seat.lane) } }
      : Object.fromEntries([heatKey, LANE_KEY].flatMap(key => own[key] ? [[key, own[key]]] : []));
    const athleteIds = entrants.find(person => person.id === id)?.members?.map(({ athleteId }) => athleteId) ?? [id];
    queue.add(athleteIds.map(athleteId => ({
      modalityId: modality.id, modelId, fields: [result, ...parts], athleteId, teamId: isTeam ? Number(id) : null, changes: { ...place, ...changes },
    })));
    return Object.fromEntries(Object.keys(changes).map(key => [key, own[key] ?? null]));
  };

  return {
    rules, calculation, isTeam, rounds: parts.length, shooters, stations, turnCount, device, updateDevice, save, hasSaved, findSeat, getOwn,
    hasPlan: !!plan,
    /** Onde o juiz está neste alvo. A organização pode ter tirado séries das regras depois. */
    getState: (turn: number, { key }: Station): StationState | undefined => {
      const state = device.stations[`${turn}:${key}`];
      return state && state.round > parts.length ? { ...state, round: parts.length, steps: [] } : state;
    },
    getSeats: (turn: number, { lanes }: Station): Seat[] => lanes.map(lane => {
      const key = getSeatKey(turn, lane);
      return { lane, shooter: shooters.find(({ id }) => id === seats.get(key)), isNobody: device.seats[key] === '' };
    }),
    seat: (turn: number, lane: number, id: string) => updateDevice(currentDevice => seatPerson(currentDevice, seats, turn, lane, id)),
    /** Uma série lançada põe a pessoa de volta na prova */
    clearSituation: { [SITUATION_KEY]: null } as ScoreChanges,
  };
}
