import { useState } from 'react';
import { PersonChecklist } from '@/components/dashboard/components/PersonChecklist';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/t';

interface FinalistPickerProps {
  people: { id: string; name: string; detail: string }[];
  suggested: string[];
  onPick: (ids: string[]) => void;
}

export function FinalistPicker({ people, suggested, onPick }: FinalistPickerProps) {
  const [selected, setSelected] = useState(suggested);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xl font-bold">{t('Quem vai para a final?')}</p>
        <p className="text-sm">{t('Já marcamos quem tem as melhores marcas, com desempate. Tire quem não vai continuar.')}</p>
      </div>
      <PersonChecklist
        people={people.map(({ id, name, detail }) => ({ id, name, badge: <span className="block font-semibold">{detail}</span> }))}
        selectedIds={selected}
        onChange={setSelected}
      />
      <div className="sticky -bottom-4 -mb-4 bg-background py-3 sm:-bottom-6">
        <Button size="lg" className="w-full text-base" onClick={() => onPick(selected)}>
          {selected.length > 0 ? t`Começar a final com ${selected.length}` : t('Terminar sem final')}
        </Button>
      </div>
    </div>
  );
}
