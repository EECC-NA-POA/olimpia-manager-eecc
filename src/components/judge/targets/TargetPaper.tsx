import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { listLanes } from '@/lib/heats';
import { toSentence } from '@/lib/planText';
import { getMissingRounds, type Shooter } from '@/lib/targetLaunch';
import { describeTargetLane, getTargetWords, type Station } from '@/lib/targets';
import { LauncherShell } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { QueueNotice } from '../QueueNotice';
import { LaunchHeader } from './LaunchHeader';
import { LetterRow } from './LetterRow';
import { PersonPaper } from './PersonPaper';
import { StationPicker } from './StationPicker';
import type { Seat, TargetLaunch } from './useTargetLaunch';
import { WhoPicker } from './WhoPicker';

interface TargetPaperProps {
  launch: TargetLaunch;
  modalityName: string;
  /** Só esta pessoa: veio de "Editar nota" */
  personId?: string;
  onClose: () => void;
}

const isFinished = (shooter: Shooter) => getMissingRounds(shooter).length === 0;

/** Passar a folha: o alvo, a pessoa e as séries dela, uma pessoa inteira por vez */
export function TargetPaper({ launch, modalityName, personId, onClose }: TargetPaperProps) {
  const { stations, turnCount, rules, shooters, hasPlan, findSeat } = launch;
  const { place } = getTargetWords(rules.venue, rules.shots);
  const getPeople = (turn: number, station: Station) => launch.getSeats(turn, station).flatMap(({ shooter }) => shooter ?? []);
  const isTurnDone = (turn: number) => {
    const people = stations.flatMap(station => getPeople(turn, station));
    return people.length > 0 && people.every(isFinished);
  };
  const [turn, setTurn] = useState(() => listLanes(turnCount).find(number => !isTurnDone(number)) ?? 1);
  const [stationKey, setStationKey] = useState<string | null>(null);
  const [lane, setLane] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const turnText = (number: number) => turnCount > 1 ? `Turno ${number}, do papel` : 'Do papel';
  const single = shooters.find(({ id }) => id === personId);
  if (single) {
    const spot = findSeat(single.id);
    return (
      <PersonPaper
        launch={launch} shooter={single} spot={spot}
        title={spot ? toSentence(describeTargetLane(rules, spot.lane)) : modalityName}
        detail={spot ? turnText(spot.turn) : 'Do papel'}
        onDone={onClose} onClose={onClose}
      />
    );
  }

  const station = stations.find(({ key }) => key === stationKey);
  const seats = station ? launch.getSeats(turn, station) : [];
  const findNext = (list: Seat[], after: number | null, doneId?: string) => {
    const start = list.findIndex(seat => seat.lane === after) + 1;
    return [...list.slice(start), ...list.slice(0, start)].find(({ shooter, isNobody }) => shooter ? shooter.id !== doneId && !isFinished(shooter) : !hasPlan && !isNobody)?.lane ?? null;
  };
  const open = (next: Station) => {
    const list = launch.getSeats(turn, next);
    setStationKey(next.key);
    // Tudo já lançado: abre a primeira pessoa, para corrigir
    setLane(findNext(list, null) ?? list.find(({ shooter }) => shooter)?.lane ?? list[0].lane);
  };
  const goOn = (doneId?: string) => {
    const next = findNext(seats, lane, doneId);
    setLane(next);
    if (next === null) setStationKey(null);
  };

  const seat = seats.find(current => current.lane === lane);
  if (station && seat) {
    const letters = seats.length > 1 && (
      <LetterRow rules={rules} seats={seats} current={lane} onPick={current => setLane(current.lane)} getText={({ shooter, isNobody }) => !shooter ? (isNobody || hasPlan ? 'vaga' : '') : shooter.situation ? 'fora' : isFinished(shooter) ? String(shooter.total) : ''} />
    );
    const title = toSentence(describeTargetLane(rules, seat.lane));
    if (seat.shooter) {
      const { shooter } = seat;
      return (
        <PersonPaper key={shooter.id} launch={launch} shooter={shooter} spot={{ turn, lane: seat.lane }} title={title} detail={turnText(turn)} letters={letters} onDone={() => goOn(shooter.id)} onClose={() => setStationKey(null)} />
      );
    }
    return (
      <LauncherShell title={title} description="Quem está aqui?" screen={`quem:${turn}:${seat.lane}`} header={<LaunchHeader title={title} detail={turnText(turn)} />} onClose={() => setStationKey(null)}>
        {letters}
        <p className="text-lg font-bold">Quem está nesta folha?</p>
        <WhoPicker launch={launch} turn={turn} seat={seat} onPick={id => launch.seat(turn, seat.lane, id)} onNobody={() => { launch.seat(turn, seat.lane, ''); goOn(); }} />
      </LauncherShell>
    );
  }

  return (
    <LauncherShell title="Passar do papel" description={`Qual ${place.one} está na folha?`} screen={`folha:${turn}:${isSearching}`} header={<LaunchHeader title="Passar do papel" detail="" />} onClose={onClose}>
      <QueueNotice onlyProblems />
      {isSearching ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PersonPicker
            people={shooters.map(({ id, name, number, branchName }) => {
              const spot = findSeat(id);
              return { id, number, label: number ? `Nº ${number}, ${name}` : name, hint: spot ? `Turno ${spot.turn}, ${describeTargetLane(rules, spot.lane)}` : branchName };
            })}
            onPick={id => {
              const spot = findSeat(id);
              if (!spot) return;
              setTurn(spot.turn);
              setStationKey(stations.find(({ lanes }) => lanes.includes(spot.lane))?.key ?? null);
              setLane(spot.lane);
              setIsSearching(false);
            }}
          />
        </div>
      ) : (
        <>
          <p className="text-xl font-bold">Qual {place.one} está na folha?</p>
          <StationPicker
            launch={launch}
            turn={turn}
            onTurn={setTurn}
            isTurnDone={isTurnDone}
            getStatus={current => {
              const people = getPeople(turn, current);
              const done = people.filter(isFinished).length;
              return people.length === 0 ? { text: hasPlan ? 'vazio' : 'falta', isDone: false } : { text: `${done} de ${people.length}`, isDone: done === people.length };
            }}
            onPick={open}
          />
        </>
      )}
      <Button variant="outline" size="lg" className="mt-auto h-14 text-base" onClick={() => setIsSearching(!isSearching)}>
        {isSearching ? 'Voltar aos ' + place.many : <><Search className="mr-2 h-5 w-5" />Procurar pelo número</>}
      </Button>
    </LauncherShell>
  );
}
