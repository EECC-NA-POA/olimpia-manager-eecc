import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import type { TeamMember } from '@/lib/api/teams';
import { t } from '@/i18n/t';

interface WhoRanProps {
  members: TeamMember[];
  /** Quantos correm em cada equipe */
  size: number;
  /** Quem já está dito */
  ran?: string[];
  onSave: (ran: string[]) => void;
  onBack?: () => void;
}

/** Revezamento com gente a mais: o tempo da equipe vai só para quem correu */
export function WhoRan({ members, size, ran = [], onSave, onBack }: WhoRanProps) {
  const [ids, setIds] = useState(ran);
  return (
    <>
      <p className="shrink-0">{t`O tempo vai só para quem competiu. Marque\u00A0${size}.`}</p>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
        <ToggleList
          label={t('Pessoas da equipe')}
          options={members.map(({ athleteId, name }) => ({ value: athleteId, label: name }))}
          selected={ids}
          onToggle={(id, isOn) => setIds(isOn ? [...ids, id] : ids.filter(other => other !== id))}
        />
      </div>
      <Button className="h-14 shrink-0 text-lg font-bold" disabled={ids.length !== size} onClick={() => onSave(ids)}>{ids.length === size ? t('Continuar') : t`Marcados: ${ids.length} de ${size}`}</Button>
      <div className="flex shrink-0 gap-2">
        {onBack && <Button variant="outline" className="h-12 flex-1" onClick={onBack}>{t('Voltar')}</Button>}
        <Button variant="ghost" className="h-12 flex-1 whitespace-normal leading-tight" onClick={() => onSave(members.map(({ athleteId }) => athleteId))}>{t('Não sei, dar a todos')}</Button>
      </div>
    </>
  );
}
