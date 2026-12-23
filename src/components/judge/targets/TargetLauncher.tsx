import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useBackButton } from '@/hooks/useBackButton';
import { listLanes } from '@/lib/heats';
import { toSentence } from '@/lib/planText';
import { countRounds, isStationDone } from '@/lib/targetLaunch';
import { getTargetWords, type Station } from '@/lib/targets';
import { LauncherScreen } from '../LauncherShell';
import { QueueNotice } from '../QueueNotice';
import { LaunchHeader } from './LaunchHeader';
import { StationLauncher } from './StationLauncher';
import { StationPicker } from './StationPicker';
import type { TargetLaunch } from './useTargetLaunch';

/** Na hora da prova: o juiz diz em que alvo está, e a tela segue com ele até o último turno */
export function TargetLauncher({ launch, modalityName, onClose }: { launch: TargetLaunch; modalityName: string; onClose: () => void }) {
  const { stations, turnCount, rules, rounds, getState } = launch;
  const { place, round: roundWord } = getTargetWords(rules.venue, rules.shots);
  const getPeople = (turn: number, station: Station) => launch.getSeats(turn, station).flatMap(({ shooter }) => shooter ?? []);
  const isDone = (turn: number, station: Station) => isStationDone(getPeople(turn, station), getState(turn, station));
  const isTurnDone = (turn: number) => stations.some(station => getPeople(turn, station).length > 0) && stations.every(station => isDone(turn, station));

  // A organização pode ter esvaziado um turno
  const openTurns = listLanes(turnCount).filter(number => !isTurnDone(number) && (!launch.hasPlan || stations.some(station => getPeople(number, station).length > 0)));

  const [turn, setTurn] = useState(openTurns[0] ?? 1);
  const isAlone = stations.length === 1;
  const [stationKey, setStationKey] = useState(isAlone ? stations[0].key : null);
  const station = stations.find(({ key }) => key === stationKey);
  const leave = () => setStationKey(null);
  useBackButton(station && !isAlone ? 1 : 0, leave);

  const nextTurn = openTurns.find(number => number > turn);
  const goOn = () => { if (nextTurn) setTurn(nextTurn); else onClose(); };
  const question = isAlone ? 'Qual turno?' : `Em qual ${place.one} você está?`;
  const goOnLabel = nextTurn ? `Começar o turno ${nextTurn}` : 'Voltar para conferir';

  if (station) {
    return (
      <StationLauncher
        key={`${turn}:${station.key}`}
        launch={launch}
        turn={turn}
        station={station}
        onLeave={isAlone && turnCount === 1 ? undefined : leave}
        onDone={isAlone ? goOn : leave}
        doneLabel={isAlone ? goOnLabel : 'Está certo'}
      />
    );
  }

  // Entre os que este aparelho já marcou, o que está mais atrás
  const [behind] = stations
    .flatMap(current => {
      const state = getState(turn, current);
      return state && !isDone(turn, current) && getPeople(turn, current).length > 0 ? [{ ...current, round: state.round }] : [];
    })
    .sort((a, b) => a.round - b.round);
  return (
    <LauncherScreen title={modalityName} description={question} screen={`onde:${turn}`} header={<LaunchHeader launch={launch} title={modalityName} detail="" />}>
      <p className="text-xl font-bold">{question}</p>
      <QueueNotice onlyProblems />
      <StationPicker
        launch={launch}
        turn={turn}
        onTurn={setTurn}
        isTurnDone={isTurnDone}
        getStatus={current => {
          const people = getPeople(turn, current);
          if (people.length === 0) return { text: launch.hasPlan ? 'vazio' : `0 de ${rounds}`, isDone: false };
          return { text: `${countRounds(people, rounds, getState(turn, current))} de ${rounds}`, isDone: isDone(turn, current) };
        }}
        onPick={({ key }) => setStationKey(key)}
      />
      <div className="mt-auto pt-2">
        {isTurnDone(turn) ? <Button size="lg" className="h-14 w-full text-lg" onClick={goOn}>{goOnLabel}</Button>
          : behind ? <Button size="lg" className="h-14 w-full text-lg" onClick={() => setStationKey(behind.key)}>{toSentence(behind.label)}, {roundWord.one} {behind.round}</Button>
          : <p className="text-center text-gray-700">Toque n{place.isMasculine ? 'o' : 'a'} {place.one}.</p>}
      </div>
    </LauncherScreen>
  );
}
