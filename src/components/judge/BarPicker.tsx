import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { BarVenue } from '@/components/venue/BarVenue';
import { formatBar } from '@/lib/heights';
import type { HeightVenue } from '@/lib/venues';
import { t } from '@/i18n/t';

/** Mais alto do que isto ninguém salta */
const HIGHEST: Record<HeightVenue, number> = { bar: 260, pole: 650 };

interface BarPickerProps {
  place: HeightVenue;
  initial: number;
  min: number;
  getLabel: (bar: string) => string;
  onPick: (bar: number) => void;
}

/** A altura da barra, de centímetro em centímetro */
export function BarPicker({ place, initial, min, getLabel, onPick }: BarPickerProps) {
  const [bar, setBar] = useState(initial);
  return (
    <div className="space-y-4">
      <BarVenue place={place} bar={bar} />
      <Stepper label={t('Altura da barra')} min={min} max={HIGHEST[place]} value={bar} onChange={setBar} format={formatBar} />
      <Button size="lg" className="h-14 w-full text-lg font-bold" onClick={() => onPick(bar)}>{getLabel(formatBar(bar))}</Button>
    </div>
  );
}
