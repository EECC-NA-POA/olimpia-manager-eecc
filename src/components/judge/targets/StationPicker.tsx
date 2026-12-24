import { Check, ChevronRight } from 'lucide-react';
import { RangeFrame, type RangeTarget, TargetRow } from '@/components/venue/TargetRange';
import { listLanes } from '@/lib/heats';
import { abbreviateName, getFirstName } from '@/lib/names';
import { toSentence } from '@/lib/planText';
import { getRangeSurface, getTargetWords, readLane, type Station } from '@/lib/targets';
import type { TargetLaunch } from './useTargetLaunch';
import { t } from '@/i18n/t';

interface StationPickerProps {
  launch: TargetLaunch;
  turn: number;
  onTurn: (turn: number) => void;
  isTurnDone: (turn: number) => boolean;
  /** "2 de 6" */
  getStatus: (station: Station) => { text: string; isDone: boolean };
  onPick: (station: Station) => void;
}

/** O primeiro nome basta. Dois iguais no mesmo alvo ganham a letra do sobrenome. */
const shortenNames = (names: string[]) => {
  const first = names.map(getFirstName);
  return first.map((name, index) => first.indexOf(name) === first.lastIndexOf(name) ? name : abbreviateName(names[index]));
};

/** Os turnos e os alvos: um toque abre o alvo em que o juiz está */
export function StationPicker({ launch: { rules, isTeam, stations, turnCount, getSeats }, turn, onTurn, isTurnDone, getStatus, onPick }: StationPickerProps) {
  const { place } = getTargetWords(rules.venue, rules.shots);
  const targets = listLanes(rules.targets).map((number): RangeTarget => {
    const station = stations.find(({ lanes }) => lanes.some(lane => readLane(lane).target === number))!;
    const people = getSeats(turn, station).filter(({ lane }) => readLane(lane).target === number).map(({ shooter }) => !!shooter);
    const { text, isDone } = getStatus(station);
    return { number, people, status: text, isDone, label: `${toSentence(place.one)} ${number}, ${text}`, onPick: () => onPick(station) };
  });
  return (
    <div>
      {turnCount > 1 && (
        <div className={`board-tabs is-${getRangeSurface(rules.venue)}`} role="group" aria-label={t('Turnos')}>
          {listLanes(turnCount).map(number => (
            <button key={number} type="button" aria-pressed={number === turn} onClick={() => onTurn(number)}>
              {t`Turno ${number}`}
              {isTurnDone(number) && <Check className="ml-1 inline h-4 w-4" strokeWidth={3} aria-label={t('terminado')} />}
            </button>
          ))}
        </div>
      )}
      <RangeFrame venue={rules.venue} className="is-picker">
        <div className="range-field">
          <TargetRow rules={rules} targets={targets} />
          <div className="range-line" aria-hidden />
        </div>
      </RangeFrame>
      {/* Pelo nome de quem está lá, o juiz tem certeza de que é o alvo dele */}
      <ul className="mt-4 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
        {stations.map(station => {
          const people = getSeats(turn, station).flatMap(({ shooter }) => shooter?.name ?? []);
          const names = isTeam ? people : shortenNames(people);
          return names.length > 0 && (
            <li key={station.key}>
              <button type="button" className="range-check" onClick={() => onPick(station)} aria-label={`${toSentence(station.label)}, ${names.join(', ')}`}>
                <span className="range-badge is-square">{station.label.replace(/^\D+/, '')}</span>
                <span className="min-w-0 flex-1 break-words font-medium leading-tight">{names.join(', ')}</span>
                {getStatus(station).isDone ? <Check className="h-6 w-6 shrink-0 text-primary" strokeWidth={3} /> : <ChevronRight className="h-5 w-5 shrink-0 text-primary" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
