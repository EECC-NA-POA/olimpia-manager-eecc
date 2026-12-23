import { useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { canMove, getFreeLanes, getHeatNumbers, getHeatRunners, isDone, type Place, type Runner } from '@/lib/heats';
import { FINAL_HEAT, getHeatLabel } from '@/lib/scoring';
import { describePlace, type HeatPerson } from './heatText';

interface PlaceDialogProps {
  person: HeatPerson;
  /** Nulo para quem ainda não tem bateria */
  from: Runner | null;
  runners: Runner[];
  size: number;
  usesLanes: boolean;
  getName: (id: string) => string;
  isSaving: boolean;
  onPick: (to: Omit<Place, 'id'>) => void;
  onClose: () => void;
}

/** "Para onde a Ana vai?": primeiro a bateria, depois a raia. Raia ocupada é troca. */
export function PlaceDialog({ person, from, runners, size, usesLanes, getName, isSaving, onPick, onClose }: PlaceDialogProps) {
  const isFinal = from?.heat === FINAL_HEAT;
  const [heat, setHeat] = useState<number | null>(isFinal ? FINAL_HEAT : null);

  const numbers = getHeatNumbers(runners);
  const newHeat = (numbers.at(-1) ?? 0) + 1;
  // Bateria que já correu não recebe mais ninguém
  const open = numbers.filter(number => getHeatRunners(runners, number).every(runner => runner.id === person.id || !isDone(runner)));
  const heatChoices = [...open, newHeat].map((number): Choice<string> => ({
    value: String(number),
    label: number === newHeat ? `Bateria ${newHeat}, nova` : getHeatLabel(number),
    hint: number === from?.heat ? 'É onde está agora' : number === newHeat ? undefined : describeRoom(runners, number, size, usesLanes),
  })).filter(({ value }) => usesLanes || Number(value) !== from?.heat);

  const pickHeat = (number: number) => {
    if (usesLanes) setHeat(number);
    else onPick({ heat: number, lane: null });
  };

  const laneChoices = heat === null ? [] : Array.from({ length: size }, (_, index) => index + 1).flatMap((lane): Choice<string>[] => {
    const current = getHeatRunners(runners, heat).find(runner => runner.lane === lane);
    if (current?.id === person.id && from?.heat === heat) return [];
    if (!current) return [{ value: String(lane), label: `Raia ${lane}`, hint: 'Livre' }];
    // Sem lugar para oferecer em troca, a outra pessoa ficaria sem bateria
    return from && canMove(current) ? [{ value: String(lane), label: `Raia ${lane}`, hint: `Troca de lugar com ${getName(current.id)}` }] : [];
  });

  return (
    <Dialog open onOpenChange={next => { if (!next && !isSaving) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words">Para onde {person.name} vai?</DialogTitle>
          <DialogDescription>
            {heat !== null ? `${getHeatLabel(heat)}: escolha a raia.` : from ? `Agora está na ${describePlace(from)}.` : 'Ainda sem bateria.'}
          </DialogDescription>
        </DialogHeader>
        {isSaving ? (
          <p role="status" className="flex items-center justify-center gap-2 py-8"><Loader2 className="h-5 w-5 animate-spin" />Salvando...</p>
        ) : heat === null ? (
          <ChoiceList label="Baterias" choices={heatChoices} value={null} onPick={value => pickHeat(Number(value))} />
        ) : (
          <>
            {!isFinal && (
              <Button variant="ghost" className="-ml-2 justify-start" onClick={() => setHeat(null)}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Outra bateria
              </Button>
            )}
            <ChoiceList label="Raias" choices={laneChoices} value={null} onPick={value => onPick({ heat, lane: Number(value) })} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const describeRoom = (runners: Runner[], heat: number, size: number, usesLanes: boolean) => {
  const count = getHeatRunners(runners, heat).length;
  if (!usesLanes) return count === 1 ? '1 pessoa' : `${count} pessoas`;
  const free = getFreeLanes(runners, heat, size).length;
  return free === 0 ? 'Cheia: dá para trocar com alguém' : free === 1 ? '1 raia livre' : `${free} raias livres`;
};
