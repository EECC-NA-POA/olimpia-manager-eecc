import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FINAL_HEAT, getHeatLabel } from '@/lib/scoring';

interface HeatPickerProps {
  /** Baterias com nota. Nulo = nota lançada sem bateria. */
  scoredHeats: Set<number | null>;
  allowsFinal: boolean;
  lanes: number;
  canCreate: boolean;
  value: number | null;
  onChange: (heat: number | null) => void;
}

/** A bateria só passa a existir com a primeira nota: até lá, fica só nesta tela */
export function HeatPicker({ scoredHeats, allowsFinal, lanes, canCreate, value, onChange }: HeatPickerProps) {
  const [newHeats, setNewHeats] = useState<number[]>([]);
  const regular = [...new Set([1, ...newHeats, ...scoredHeats])]
    .filter((heat): heat is number => heat !== null && heat !== FINAL_HEAT)
    .sort((a, b) => a - b);
  const heats = [
    ...(scoredHeats.has(null) ? [null] : []),
    ...regular,
    ...(allowsFinal || scoredHeats.has(FINAL_HEAT) ? [FINAL_HEAT] : []),
  ];

  const createHeat = () => {
    const next = regular.at(-1)! + 1;
    setNewHeats([...newHeats, next]);
    onChange(next);
  };

  return (
    <div role="group" aria-label="Bateria" className="space-y-2 rounded-xl border bg-card p-4">
      <p className="font-medium">Escolha a bateria</p>
      <div className="flex flex-wrap gap-2">
        {heats.map(heat => (
          <Button key={heat} variant={heat === value ? 'default' : 'outline'} aria-pressed={heat === value} onClick={() => onChange(heat)}>
            {heat === null ? 'Sem bateria' : getHeatLabel(heat)}
          </Button>
        ))}
        {canCreate && regular.at(-1)! < FINAL_HEAT - 1 && (
          <Button variant="outline" className="border-dashed" onClick={createHeat}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nova bateria
          </Button>
        )}
      </div>
      {lanes > 0 && <p className="text-sm text-muted-foreground">Cada bateria tem {lanes === 1 ? '1 raia' : `até ${lanes} raias`}.</p>}
    </div>
  );
}
