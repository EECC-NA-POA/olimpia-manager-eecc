import { Button } from '@/components/ui/button';
import { describeTargetLane } from '@/lib/targets';
import { PersonPicker } from '../PersonPicker';
import type { Seat, TargetLaunch } from './useTargetLaunch';

interface WhoPickerProps {
  launch: TargetLaunch;
  turn: number;
  seat: Seat;
  onPick: (id: string) => void;
  onNobody: () => void;
}

/** Quem está nesta letra, quando a montagem não diz ou quando a pessoa trocou de lugar */
export function WhoPicker({ launch: { shooters, findSeat, rules }, turn, seat, onPick, onNobody }: WhoPickerProps) {
  const people = shooters
    .filter(({ id }) => id !== seat.shooter?.id)
    .map(shooter => ({ shooter, place: findSeat(shooter.id) }))
    // Quem ainda não tem lugar vem primeiro
    .sort((a, b) => Number(!!a.place) - Number(!!b.place) || Number(a.shooter.number || Infinity) - Number(b.shooter.number || Infinity) || a.shooter.name.localeCompare(b.shooter.name, 'pt-BR'));
  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
      <PersonPicker
        people={people.map(({ shooter: { id, name, number, branchName }, place }) => ({
          id,
          label: number ? `Nº ${number}, ${name}` : name,
          hint: place ? `${place.turn === turn ? '' : `Turno ${place.turn}, `}${describeTargetLane(rules, place.lane)}` : branchName || 'Sem lugar ainda',
          number,
        }))}
        onPick={onPick}
      />
      <Button type="button" variant="outline" className="h-14 w-full text-base" onClick={onNobody}>Ninguém aqui</Button>
    </div>
  );
}
