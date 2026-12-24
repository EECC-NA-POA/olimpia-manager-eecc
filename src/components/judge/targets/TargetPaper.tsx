import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBackButton } from '@/hooks/useBackButton';
import { listLanes } from '@/lib/heats';
import { toSentence } from '@/lib/planText';
import { getMissingRounds, type Shooter } from '@/lib/targetLaunch';
import { describeTargetLane, formatPoints, getTargetWords, type Station } from '@/lib/targets';
import { LauncherScreen } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { QueueNotice } from '../QueueNotice';
import { LaunchHeader } from './LaunchHeader';
import { LetterRow } from './LetterRow';
import { PersonPaper } from './PersonPaper';
import { describeSpot } from './roundEntry';
import { StationPicker } from './StationPicker';
import type { Seat, TargetLaunch } from './useTargetLaunch';
import { WhoPicker } from './WhoPicker';
import { t, tAs } from '@/i18n/t';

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
  /** Achada pelo número, e sem lugar na montagem */
  const [looseId, setLooseId] = useState<string | null>(null);
  const leave = () => { setStationKey(null); setIsSearching(false); setLooseId(null); };
  useBackButton(stationKey || isSearching || looseId ? 1 : 0, leave);

  const turnText = (number: number) => turnCount > 1 ? t`Turno ${number}, do papel` : t('Do papel');
  const single = shooters.find(({ id }) => id === (personId ?? looseId));
  if (single) {
    const spot = findSeat(single.id);
    return (
      <PersonPaper
        launch={launch} shooter={single} spot={spot}
        title={spot ? toSentence(describeTargetLane(rules, spot.lane)) : modalityName}
        detail={spot ? turnText(spot.turn) : t('Do papel')}
        onDone={personId ? onClose : leave}
      />
    );
  }

  const station = stations.find(({ key }) => key === stationKey);
  const seats = station ? launch.getSeats(turn, station) : [];
  /** Quem falta passar, em roda, depois de `after`, que já acabou */
  const findNext = (list: Seat[], after: number | null) => {
    const start = list.findIndex(seat => seat.lane === after);
    return [...list.slice(start + 1), ...list.slice(0, Math.max(start, 0))].find(({ shooter, isNobody }) => shooter ? !isFinished(shooter) : !hasPlan && !isNobody)?.lane ?? null;
  };
  const open = (next: Station) => {
    const list = launch.getSeats(turn, next);
    setStationKey(next.key);
    // Tudo já lançado: abre a primeira pessoa, para corrigir
    setLane(findNext(list, null) ?? list.find(({ shooter }) => shooter)?.lane ?? list[0].lane);
  };
  const goOn = () => {
    const next = findNext(seats, lane);
    setLane(next);
    if (next === null) setStationKey(null);
  };

  const seat = seats.find(current => current.lane === lane);
  if (station && seat) {
    const letters = seats.length > 1 && (
      <LetterRow rules={rules} seats={seats} current={lane} onPick={current => setLane(current.lane)} getText={({ shooter, isNobody }) => !shooter ? (isNobody || hasPlan ? t('vaga') : '') : shooter.situation ? t('fora') : isFinished(shooter) ? formatPoints(shooter.total) : ''} />
    );
    const title = toSentence(describeTargetLane(rules, seat.lane));
    if (seat.shooter) {
      const { shooter } = seat;
      return (
        <PersonPaper key={shooter.id} launch={launch} shooter={shooter} spot={{ turn, lane: seat.lane }} title={title} detail={turnText(turn)} letters={letters} onDone={goOn} />
      );
    }
    return (
      <LauncherScreen title={title} description={t('Quem está aqui?')} screen={`quem:${turn}:${seat.lane}`} header={<LaunchHeader launch={launch} title={title} detail={turnText(turn)} />}>
        {letters}
        <p className="text-lg font-bold">{t('Quem está nesta folha?')}</p>
        <WhoPicker launch={launch} seat={seat} onPick={id => launch.seat(turn, seat.lane, id)} onNobody={() => { launch.seat(turn, seat.lane, ''); goOn(); }} />
      </LauncherScreen>
    );
  }

  return (
    <LauncherScreen title={t('Passar do papel')} description={t`Qual ${place.one} está na folha?`} screen={`folha:${turn}:${isSearching}`} header={<LaunchHeader launch={launch} title={t('Passar do papel')} detail="" />}>
      <QueueNotice onlyProblems />
      {isSearching ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PersonPicker
            people={shooters.map(({ id, name, number, branchName }) => {
              const spot = findSeat(id);
              return { id, number, label: number ? t`Nº ${number}, ${name}` : name, hint: spot ? describeSpot(launch, spot) : branchName };
            })}
            onPick={id => {
              const spot = findSeat(id);
              const found = spot && stations.find(({ lanes }) => lanes.includes(spot.lane));
              setIsSearching(false);
              if (!found) return setLooseId(id);
              setTurn(spot.turn);
              setStationKey(found.key);
              setLane(spot.lane);
            }}
          />
        </div>
      ) : (
        <>
          <p className="text-xl font-bold">{t`Qual ${place.one} está na folha?`}</p>
          <StationPicker
            launch={launch}
            turn={turn}
            onTurn={setTurn}
            isTurnDone={isTurnDone}
            getStatus={current => {
              const people = getPeople(turn, current);
              const done = people.filter(isFinished).length;
              return people.length === 0 ? { text: hasPlan ? t('vazio') : tAs('folha sem nomes')`falta`, isDone: false } : { text: t`${done} de ${people.length}`, isDone: done === people.length };
            }}
            onPick={open}
          />
        </>
      )}
      <Button variant="outline" size="lg" className="mt-auto h-14 text-base" onClick={() => setIsSearching(!isSearching)}>
        {isSearching ? t('Voltar aos ') + place.many : <><Search className="mr-2 h-5 w-5" />{t('Procurar pelo número')}</>}
      </Button>
    </LauncherScreen>
  );
}
